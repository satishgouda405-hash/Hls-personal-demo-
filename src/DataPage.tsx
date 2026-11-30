import { useRef, useState } from "react";
import { APP_VERSION, CONTENT_VERSION, REGISTRY } from "./data/catalogue";
import { useStore } from "./store";
import {
  makeBackup,
  MAX_BACKUP_BYTES,
  parseBackup,
  readableSummary,
} from "./validation";
import { now } from "./model";
import type { Backup } from "./types";
import {
  Button,
  CheckField,
  dateText,
  Dialog,
  Icon,
  Notice,
  PageHeading,
  Tag,
} from "./components/ui";

function download(text: string, name: string, type: string) {
  const blob = new Blob([text], { type }),
    url = URL.createObjectURL(blob),
    anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function DataPage() {
  const store = useStore(),
    data = store.data!,
    input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [backup, setBackup] = useState<Backup | null>(null);
  const [confirmation, setConfirmation] = useState(""),
    [ack, setAck] = useState(false),
    [busy, setBusy] = useState(false);
  const [erase, setErase] = useState<"erase" | "sample" | null>(null);
  const targetMode = backup?.history.mode ?? store.mode;
  const restorePhrase = `RESTORE ${targetMode.toUpperCase()}`;
  const erasePhrase =
    erase === "sample" ? "RESET SAMPLE" : `ERASE ${store.mode.toUpperCase()}`;
  const reportError = (e: unknown) =>
    setError(
      e instanceof Error
        ? e.message
        : "Nothing was changed. Please try a compatible local backup.",
    );
  const exportData = async (readable: boolean) => {
    setError("");
    setNotice("");
    try {
      await store.flush();
      const stamp = new Date().toISOString().slice(0, 10);
      if (readable)
        download(
          readableSummary(data),
          `hls-${store.mode}-${stamp}-summary.txt`,
          "text/plain;charset=utf-8",
        );
      else {
        const json = JSON.stringify(makeBackup(data), null, 2);
        if (new TextEncoder().encode(json).length > MAX_BACKUP_BYTES)
          throw new Error(
            "This export exceeds the 25 MB restore limit. Do not assume it can be restored.",
          );
        download(json, `hls-${store.mode}-${stamp}.json`, "application/json");
      }
      setNotice(
        "The file was prepared for a browser download. It is not encrypted or sent to an external service. Keep it somewhere you control.",
      );
    } catch (e) {
      if (store.saveError) {
        try {
          download(
            readable
              ? readableSummary(data)
              : JSON.stringify(makeBackup(data), null, 2),
            `hls-${store.mode}-unsaved-work.${readable ? "txt" : "json"}`,
            readable ? "text/plain" : "application/json",
          );
          setNotice(
            "Export prepared from the work still in this tab. Browser storage reported a problem; check the downloaded file before leaving.",
          );
        } catch (exportError) {
          reportError(exportError);
        }
      } else reportError(e);
    }
  };
  const chooseBackup = async (file?: File) => {
    if (!file) return;
    setError("");
    setNotice("");
    try {
      if (file.size > MAX_BACKUP_BYTES)
        throw new Error(
          "That file exceeds the 25 MB restore limit. Nothing was changed.",
        );
      const parsed = parseBackup(await file.text());
      setBackup(parsed);
      setConfirmation("");
      setAck(false);
    } catch (e) {
      reportError(e);
    } finally {
      if (input.current) input.current.value = "";
    }
  };
  const restore = async () => {
    if (!backup || confirmation !== restorePhrase || !ack) return;
    setBusy(true);
    setError("");
    try {
      await store.replace(backup.history);
      setBackup(null);
      setNotice(
        `${backup.history.mode === "sample" ? "Fictional sample" : "Personal"} history restored. The other history was not replaced.`,
      );
    } catch (e) {
      reportError(e);
    } finally {
      setBusy(false);
    }
  };
  const eraseData = async () => {
    if (confirmation !== erasePhrase || !ack) return;
    setBusy(true);
    setError("");
    try {
      await store.reset(erase === "sample");
      setErase(null);
      setNotice(
        erase === "sample"
          ? "Prepared fictional examples reloaded. Personal history was not changed."
          : `${store.mode === "personal" ? "Personal" : "Sample"} history erased from this application’s browser store. Exported files are not deleted.`,
      );
    } catch (e) {
      reportError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PageHeading
        eyebrow="YOUR DEVICE. YOUR CHOICE."
        title="Your data stays here."
      >
        No account, submission endpoint, analytics, or runtime external service.
        These controls act on this browser’s local history.
      </PageHeading>
      <Notice tone="amber" title="Local does not mean encrypted or backed up">
        Browser storage is not encrypted or a secure vault. It may be accessible
        to another user of the same device/profile, and browser clearing or
        storage eviction can remove it. There is no cloud backup or guaranteed
        recovery. Keep sensitive information out. Make and check your own
        exports.
      </Notice>
      {error && (
        <div className="section">
          <Notice tone="amber" title="Action not completed" alert>
            {error}
          </Notice>
        </div>
      )}
      {notice && (
        <div className="section">
          <Notice title="Local data action" alert>
            {notice}
          </Notice>
        </div>
      )}
      <div className="data-overview panel section">
        <div>
          <span className="tiny-label">CURRENT HISTORY</span>
          <h2>
            {store.mode === "personal"
              ? "My personal space"
              : "Fictional sample space"}
          </h2>
          <p className="muted">
            {data.goals.length} goals · {data.attempts.length} activity records
            · {data.goalReviews.length} goal reviews
          </p>
        </div>
        <Tag tone={store.mode === "sample" ? "amber" : "sage"}>
          {store.mode === "sample" ? "Fictional records" : "Browser-local"}
        </Tag>
      </div>
      <div className="data-grid">
        <section className="panel">
          <span className="data-icon">
            <Icon name="Download" size={25} />
          </span>
          <h2>Keep your own copy</h2>
          <p>
            JSON contains this history’s goals, drafts, originals, context,
            task/rubric snapshots, reviews, and versions. It is the restorable
            backup. The readable summary is not a restore file.
          </p>
          <p className="small muted">
            Exports may contain your notes and are not encrypted. The other
            history is excluded.
          </p>
          <div className="button-column">
            <Button onClick={() => void exportData(false)}>
              <Icon name="Download" size={17} />
              Export JSON backup
            </Button>
            <Button variant="secondary" onClick={() => void exportData(true)}>
              Export readable summary
            </Button>
          </div>
        </section>
        <section className="panel">
          <span className="data-icon">
            <Icon name="FolderOpen" size={25} />
          </span>
          <h2>Restore a checked backup</h2>
          <p>
            Choose a JSON file from your device. It is read locally, not
            uploaded. The app validates the format, references, evidence rules,
            and two-active-goal limit before a preview.
          </p>
          <p className="small muted">
            Restore replaces only the backup’s matching history after
            confirmation. Maximum file size: 25 MB. Unknown formats are not
            migrated automatically.
          </p>
          <input
            ref={input}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            aria-label="Choose a JSON backup file, read locally"
            disabled={store.readOnly}
            onChange={(e) => void chooseBackup(e.target.files?.[0])}
          />
          <Button
            variant="secondary"
            disabled={store.readOnly}
            onClick={() => input.current?.click()}
          >
            <Icon name="FolderOpen" size={17} />
            Choose JSON backup
          </Button>
        </section>
        <section className="panel">
          <h2>A little more readable</h2>
          <p>
            Text follows your browser’s zoom and size settings. This preference
            also enlarges the app’s base text; it does not affect evidence or
            results.
          </p>
          <CheckField
            checked={data.settings.largeText}
            onChange={(value) => {
              try {
                store.apply((h) => ({
                  ...h,
                  updatedAt: now(),
                  settings: { ...h.settings, largeText: value },
                }));
              } catch (e) {
                reportError(e);
              }
            }}
            disabled={store.readOnly}
          >
            Use larger text
          </CheckField>
          <p className="small muted">
            Motion is minimal and respects reduced-motion preferences. No timers
            or speed scores are used.
          </p>
        </section>
        <section className="panel">
          <h2>Start fresh, deliberately</h2>
          <p>
            Erase the current history, including originals, drafts, reviews, and
            key familiarity. The other history stays separate. There is no
            automatic undo or recovery.
          </p>
          <Button
            variant="caution"
            disabled={store.readOnly}
            onClick={() => {
              setErase("erase");
              setConfirmation("");
              setAck(false);
            }}
          >
            <Icon name="Trash2" size={17} />
            Erase {store.mode} history
          </Button>
          {store.mode === "sample" && (
            <div className="section-small">
              <Button
                variant="secondary"
                disabled={store.readOnly}
                onClick={() => {
                  setErase("sample");
                  setConfirmation("");
                  setAck(false);
                }}
              >
                Reload prepared fictional examples
              </Button>
            </div>
          )}
        </section>
      </div>
      <section className="panel section">
        <h2>What the app does—and does not—keep</h2>
        <ul className="gentle-list">
          <li>
            Your task-relevant text, goal choices, drafts, and dated self-checks
            are in IndexedDB for this origin and browser profile.
          </li>
          <li>
            Sample and personal histories use different storage keys. Switching
            does not merge them.
          </li>
          <li>
            The original response is preserved before a key/example is shown.
            Later corrections append records.
          </li>
          <li>
            No raw evidence files, medical history, actual financial details,
            private messages, or other people’s identifiers are requested.
          </li>
          <li>
            A static server delivers application files only. No entered content
            is included in app URLs or network requests by the application.
          </li>
          <li>
            Use one editing tab. Where supported, another tab opens read-only to
            prevent competing edits.
          </li>
          <li>
            A different browser, device, profile, address, or port has different
            storage. Bring a checked JSON backup when moving.
          </li>
        </ul>
        <p className="small muted">
          App {APP_VERSION} · Pack {CONTENT_VERSION} · Catalogue {REGISTRY}.
          These version labels do not prove scientific validity or independent
          verification.
        </p>
      </section>
      {backup && (
        <Dialog
          title="Preview restore—nothing changed yet"
          onClose={() => !busy && setBackup(null)}
          actions={
            <>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => setBackup(null)}
              >
                Cancel restore
              </Button>
              <Button
                disabled={
                  busy ||
                  !ack ||
                  confirmation !== restorePhrase ||
                  store.readOnly
                }
                onClick={() => void restore()}
              >
                {busy
                  ? "Restoring locally…"
                  : `Confirm restore to ${backup.history.mode}`}
              </Button>
            </>
          }
        >
          <Tag tone={backup.history.mode === "sample" ? "amber" : "sage"}>
            {backup.history.mode.toUpperCase()} history only
          </Tag>
          <dl className="restore-facts">
            <div>
              <dt>Exported</dt>
              <dd>{dateText(backup.exportedAt, true)}</dd>
            </div>
            <div>
              <dt>App/schema</dt>
              <dd>
                {backup.appVersion} / {backup.schemaVersion}
              </dd>
            </div>
            <div>
              <dt>Records</dt>
              <dd>
                {backup.history.goals.length} goals,{" "}
                {backup.history.attempts.length} attempts,{" "}
                {backup.history.goalReviews.length} reviews
              </dd>
            </div>
            <div>
              <dt>Active goals</dt>
              <dd>
                {
                  backup.history.goals.filter((g) => g.status === "active")
                    .length
                }
              </dd>
            </div>
            <div>
              <dt>Historical task versions</dt>
              <dd>
                {backup.history.attempts.some(
                  (a) => a.content.taskVersion !== CONTENT_VERSION,
                )
                  ? "Present; comparability not assumed"
                  : "Current draft versions"}
              </dd>
            </div>
          </dl>
          <Notice tone="amber">
            This replaces {backup.history.mode} history only. Make a JSON export
            first if you want to keep its current records. The other history is
            not replaced. A valid format does not authenticate the evidence or
            task performance.
          </Notice>
          <CheckField checked={ack} onChange={setAck}>
            I understand this replaces the matching local history.
          </CheckField>
          <label className="field">
            <span>Type {restorePhrase} to confirm</span>
            <input
              autoComplete="off"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
            />
          </label>
        </Dialog>
      )}
      {erase && (
        <Dialog
          title={
            erase === "sample"
              ? "Replace the sample history?"
              : `Erase ${store.mode} history?`
          }
          onClose={() => !busy && setErase(null)}
          actions={
            <>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => setErase(null)}
              >
                Keep my history
              </Button>
              <Button
                variant="caution"
                disabled={
                  busy || !ack || confirmation !== erasePhrase || store.readOnly
                }
                onClick={() => void eraseData()}
              >
                {busy
                  ? "Updating local store…"
                  : erase === "sample"
                    ? "Confirm sample reset"
                    : "Confirm erase"}
              </Button>
            </>
          }
        >
          <p>
            {erase === "sample"
              ? "This replaces only sample records with the prepared N01–N10 fictional walkthroughs. Personal history stays untouched."
              : `This removes ${store.mode} records from this application’s browser store, including drafts and preserved originals. It cannot remove copies you downloaded or guarantee forensic erasure from browser/device backups.`}
          </p>
          <CheckField checked={ack} onChange={setAck}>
            I understand there is no automatic undo.
          </CheckField>
          <label className="field">
            <span>Type {erasePhrase} to confirm</span>
            <input
              autoComplete="off"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
            />
          </label>
        </Dialog>
      )}
    </>
  );
}
