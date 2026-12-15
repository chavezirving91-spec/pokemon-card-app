import { useState } from "react";
import { enabledSets, laterEraNames } from "../catalog";
import { displayEras, useEraCatalog, type EraGroup } from "../eraSets";
import { formatApiDate } from "../format";
import { combineProgress, isSetReviewed, ownedLabel, reviewedLabel, setProgress } from "../progress";
import { listsHref, swipeHref } from "../routes";
import { useBinder } from "../state";
import type { DecisionRecord } from "../types";
import { BackupActions } from "./Backup";
import { IconLists } from "./Icons";

const ERA_OPEN_KEY = "binder.ui.eraOpen";

function readOpen(): Record<string, boolean> {
  const fallback = { sm: true, xy: false, bw: false };
  try {
    const raw = localStorage.getItem(ERA_OPEN_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      sm: typeof parsed.sm === "boolean" ? parsed.sm : fallback.sm,
      xy: typeof parsed.xy === "boolean" ? parsed.xy : fallback.xy,
      bw: typeof parsed.bw === "boolean" ? parsed.bw : fallback.bw,
    };
  } catch {
    return fallback;
  }
}

export function SetPicker() {
  const { decisions, saveError } = useBinder();
  const remote = useEraCatalog();
  const later = laterEraNames();
  const eras = displayEras(enabledSets(), remote.xy, remote.sm);
  const [open, setOpen] = useState(readOpen);

  function toggle(id: string) {
    setOpen((current) => {
      const next = { ...current, [id]: !current[id] };
      try {
        localStorage.setItem(ERA_OPEN_KEY, JSON.stringify(next));
      } catch {
        /* collapse preference is optional */
      }
      return next;
    });
  }

  return (
    <div className="screen">
      <header className="topbar picker-bar">
        <div className="wordmark">
          <p className="brand">Binder</p>
          <h1>Sets</h1>
        </div>
        <a className="icon-btn" href={listsHref("want")} aria-label="Wishlist, owned, and passed">
          <IconLists />
        </a>
      </header>
      <div className="scroll picker-scroll">
        {saveError && <p className="banner">{saveError}</p>}
        {remote.error && <p className="banner">{remote.error}</p>}
        <p className="lede">One card at a time. Right to want it, left to pass, up if it's already in your binder.</p>
        {eras.map((era) => (
          <EraSection
            key={era.id}
            era={era}
            open={open[era.id] ?? false}
            loading={remote.loading && era.sets.length === 0 && era.id !== "bw"}
            decisions={decisions}
            onToggle={() => toggle(era.id)}
          />
        ))}
        <p className="later">{later.join(", ")} stay off until their set lists are wired up the same way.</p>
        <BackupActions />
      </div>
    </div>
  );
}

function EraSection({
  era,
  open,
  loading,
  decisions,
  onToggle,
}: {
  era: EraGroup;
  open: boolean;
  loading: boolean;
  decisions: Record<string, DecisionRecord>;
  onToggle: () => void;
}) {
  const progress = combineProgress(era.sets.map((set) => setProgress(decisions, set.total, set.id)));
  const done = isSetReviewed(progress);
  return (
    <section className="era" data-testid={`era-${era.id}`}>
      <button type="button" className="era-toggle" aria-expanded={open} onClick={onToggle}>
        <span className="era-title">
          <span>
            {era.name}
            <span className="era-count">{loading ? "Loading sets…" : `${era.sets.length} sets`}</span>
          </span>
          <span className={open ? "era-chevron open" : "era-chevron"} aria-hidden="true" />
        </span>
        {!loading && (
          <>
            <p className="era-stat">{reviewedLabel(progress)}</p>
            <div className={done ? "meter reviewed complete" : "meter reviewed"} aria-hidden="true">
              <span style={{ width: `${progress.reviewedPct}%` }} />
            </div>
            <p className={progress.ownedPct == null ? "era-stat quiet" : "era-stat"}>{ownedLabel(progress)}</p>
            {progress.ownedPct != null && (
              <div className="meter owned" aria-hidden="true">
                <span style={{ width: `${progress.ownedPct}%` }} />
              </div>
            )}
          </>
        )}
      </button>
      {open && !loading && (
        <div className="set-list">
          {era.sets.map((set) => {
            const setState = setProgress(decisions, set.total, set.id);
            const setDone = isSetReviewed(setState);
            return (
              <a
                key={set.id}
                className={setDone ? "set-card is-done" : "set-card"}
                href={swipeHref(set.id)}
                data-testid={`set-${set.id}`}
              >
                <img className="set-logo" src={set.logo} alt="" onError={(event) => (event.currentTarget.style.display = "none")} />
                <div className="set-card-top">
                  <img className="symbol" src={set.symbol} alt="" width={36} height={36} />
                  <div>
                    <strong>{set.name}</strong>
                    <span className="code">
                      {set.ptcgoCode}
                      {setDone && <span className="done-mark">Done</span>}
                    </span>
                  </div>
                </div>
                <p className="set-sub">
                  {formatApiDate(set.releaseDate)} · {set.total} cards
                  {set.id === "bw11"
                    ? " · secrets & Radiant Collection"
                    : set.total !== set.printedTotal
                      ? " · includes secrets"
                      : ""}
                </p>
                <div className="set-stats">
                  <div>
                    <p className="set-stat">{reviewedLabel(setState)}</p>
                    <div className={setDone ? "meter reviewed complete" : "meter reviewed"} aria-hidden="true">
                      <span style={{ width: `${setState.reviewedPct}%` }} />
                    </div>
                  </div>
                  <div>
                    <p className={setState.ownedPct == null ? "set-stat quiet" : "set-stat"}>{ownedLabel(setState)}</p>
                    {setState.ownedPct != null && (
                      <div className="meter owned" aria-hidden="true">
                        <span style={{ width: `${setState.ownedPct}%` }} />
                      </div>
                    )}
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      )}
    </section>
  );
}
