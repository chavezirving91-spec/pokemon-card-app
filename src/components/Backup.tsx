import { useRef, useState } from "react";
import { buildBackup, parseBackup } from "../storage";
import { useBinder } from "../state";

export function BackupActions() {
  const { decisions, replaceDecisions, mergeDecisions } = useBinder();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<{ decisions: ReturnType<typeof parseBackup> & { ok: true }; name: string } | null>(null);

  function exportLists() {
    const blob = new Blob([JSON.stringify(buildBackup(decisions), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `binder-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function onFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    try {
      const parsed = parseBackup(JSON.parse(await file.text()));
      if (!parsed.ok) {
        setError(parsed.error);
        return;
      }
      setPending({ decisions: parsed, name: file.name });
    } catch {
      setError("That file isn't valid JSON.");
    }
  }

  const count = pending ? Object.keys(pending.decisions.decisions).length : 0;

  return (
    <div className="backup">
      <button type="button" onClick={exportLists}>
        Export
      </button>
      <button type="button" onClick={() => inputRef.current?.click()}>
        Import
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(event) => {
          void onFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {error && <p className="form-error">{error}</p>}
      {pending && (
        <div className="sheet-backdrop" role="presentation" onClick={() => setPending(null)}>
          <div
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="grabber" />
            <h2 id="import-title">Import backup</h2>
            <p>
              <strong>{pending.name}</strong> has {count} {count === 1 ? "card" : "cards"}.
              {pending.decisions.skipped > 0 ? ` Skipped ${pending.decisions.skipped} unreadable rows.` : ""}
            </p>
            <button
              type="button"
              className="sheet-btn solid"
              onClick={() => {
                replaceDecisions(pending.decisions.decisions);
                setPending(null);
              }}
            >
              Replace my lists
            </button>
            <button
              type="button"
              className="sheet-btn"
              onClick={() => {
                mergeDecisions(pending.decisions.decisions);
                setPending(null);
              }}
            >
              Merge into my lists
            </button>
            <button type="button" className="sheet-btn quiet" onClick={() => setPending(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
