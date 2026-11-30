import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createSampleHistory } from "./data/fixtures";
import { emptyHistory } from "./model";
import { loadHistory, persistHistory } from "./storage";
import { validateHistory } from "./validation";
import type { HistoryData, HistoryMode } from "./types";

interface Store {
  data: HistoryData | null;
  mode: HistoryMode;
  loading: boolean;
  saveState: "loading" | "saving" | "saved" | "error" | "readonly";
  saveError: string;
  readOnly: boolean;
  lockSupported: boolean;
  savedAt: string | null;
  apply: (update: (current: HistoryData) => HistoryData) => HistoryData;
  switchMode: (mode: HistoryMode) => Promise<void>;
  flush: () => Promise<void>;
  replace: (data: HistoryData) => Promise<void>;
  reset: (sampleFixtures?: boolean) => Promise<void>;
}
const StoreContext = createContext<Store | null>(null);
export function StoreProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<HistoryMode>(() => {
    try {
      return localStorage.getItem("hls-history-mode") === "sample"
        ? "sample"
        : "personal";
    } catch {
      return "personal";
    }
  });
  const [data, setData] = useState<HistoryData | null>(null);
  const dataRef = useRef<HistoryData | null>(null);
  const queue = useRef(Promise.resolve());
  const errorRef = useRef("");
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<Store["saveState"]>("loading");
  const [saveError, setSaveError] = useState("");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [readOnly, setReadOnly] = useState(true);
  const [lockReady, setLockReady] = useState(false);
  const [lockSupported, setLockSupported] = useState(true);
  const pending = useRef(0);
  const setError = (message: string) => {
    errorRef.current = message;
    setSaveError(message);
    setSaveState("error");
  };

  useEffect(() => {
    let release: (() => void) | undefined;
    let disposed = false;
    if ("locks" in navigator) {
      navigator.locks
        .request(
          "hls-personal-demo-single-editor",
          { ifAvailable: true },
          async (lock) => {
            if (disposed) return;
            setReadOnly(!lock);
            setLockReady(true);
            if (lock)
              await new Promise<void>((resolve) => {
                release = resolve;
              });
          },
        )
        .catch(() => {
          if (!disposed) {
            setLockSupported(false);
            setReadOnly(false);
            setLockReady(true);
          }
        });
    } else {
      setLockSupported(false);
      setReadOnly(false);
      setLockReady(true);
    }
    return () => {
      disposed = true;
      release?.();
    };
  }, []);

  useEffect(() => {
    if (!lockReady) return;
    let cancelled = false;
    setLoading(true);
    setSaveState("loading");
    (async () => {
      try {
        let stored = await loadHistory(mode);
        if (!stored) {
          stored =
            mode === "sample"
              ? createSampleHistory()
              : emptyHistory("personal");
          if (!readOnly) await persistHistory(stored);
        }
        if (cancelled) return;
        dataRef.current = stored;
        setData(stored);
        errorRef.current = "";
        setSaveError("");
        setSavedAt(stored.updatedAt);
        setSaveState(readOnly ? "readonly" : "saved");
      } catch {
        if (cancelled) return;
        const memory = emptyHistory(mode);
        dataRef.current = memory;
        setData(memory);
        setError(
          "Browser storage could not be opened or its saved data was not compatible. Do not assume work is saved. Export any work you retain; an explicit reset is available in Your data.",
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mode, lockReady, readOnly]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (pending.current > 0 || errorRef.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const apply = useCallback(
    (update: (current: HistoryData) => HistoryData) => {
      if (readOnly)
        throw new Error(
          "Another HLS tab is editing this browser history. Use that tab, or close it and reload here.",
        );
      if (!dataRef.current) throw new Error("History is still loading.");
      const next = update(dataRef.current);
      dataRef.current = next;
      setData(next);
      setSaveState("saving");
      pending.current += 1;
      queue.current = queue.current.then(async () => {
        try {
          if (errorRef.current) throw new Error(errorRef.current);
          await persistHistory(next);
          setSavedAt(next.updatedAt);
        } catch (error) {
          setError(
            error instanceof Error
              ? error.message
              : "Not saved. Export your work before leaving.",
          );
        } finally {
          pending.current -= 1;
          if (!pending.current && !errorRef.current) setSaveState("saved");
        }
      });
      return next;
    },
    [readOnly],
  );
  const flush = useCallback(async () => {
    await queue.current;
    if (errorRef.current) throw new Error(errorRef.current);
  }, []);
  const switchMode = useCallback(
    async (nextMode: HistoryMode) => {
      if (nextMode === mode) return;
      await flush();
      try {
        localStorage.setItem("hls-history-mode", nextMode);
      } catch {
        /* Mode preference is optional; history remains in IndexedDB. */
      }
      dataRef.current = null;
      setData(null);
      setMode(nextMode);
      window.location.hash = "/";
    },
    [mode, flush],
  );
  const replace = useCallback(
    async (replacement: HistoryData) => {
      if (readOnly)
        throw new Error("Only the editing tab can restore or erase history.");
      await queue.current;
      const valid = validateHistory(replacement);
      await persistHistory(valid);
      errorRef.current = "";
      setSaveError("");
      if (valid.mode === mode) {
        dataRef.current = valid;
        setData(valid);
        setSavedAt(valid.updatedAt);
        setSaveState("saved");
      } else {
        try {
          localStorage.setItem("hls-history-mode", valid.mode);
        } catch {
          /* Optional preference. */
        }
        setMode(valid.mode);
        window.location.hash = "/data";
      }
    },
    [mode, readOnly],
  );
  const reset = useCallback(
    async (sampleFixtures = false) => {
      await replace(
        sampleFixtures ? createSampleHistory() : emptyHistory(mode),
      );
    },
    [mode, replace],
  );

  return (
    <StoreContext.Provider
      value={{
        data,
        mode,
        loading,
        saveState,
        saveError,
        readOnly,
        lockSupported,
        savedAt,
        apply,
        switchMode,
        flush,
        replace,
        reset,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}
export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("StoreProvider is required.");
  return store;
}
