import { openDB } from "idb";
import { emptyHistory } from "./model";
import { validateHistory } from "./validation";
import type { HistoryData, HistoryMode } from "./types";

let cachedConnection: ReturnType<typeof openDB> | null = null;
const dbPromise = () =>
  (cachedConnection ??= openDB("hls-personal-demo-v1", 1, {
    upgrade(db) {
      db.createObjectStore("histories");
    },
  }));
export async function loadHistory(
  mode: HistoryMode,
): Promise<HistoryData | null> {
  const db = await dbPromise();
  const data: unknown = await db.get("histories", mode);
  return data == null ? null : validateHistory(data);
}
export async function persistHistory(history: HistoryData): Promise<void> {
  const db = await dbPromise();
  const tx = db.transaction("histories", "readwrite");
  await tx.store.put(structuredClone(history), history.mode);
  await tx.done;
}
export async function eraseHistory(mode: HistoryMode): Promise<HistoryData> {
  const replacement = emptyHistory(mode);
  await persistHistory(replacement);
  return replacement;
}
