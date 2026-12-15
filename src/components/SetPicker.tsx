import { enabledEras, laterEraNames } from "../catalog";
import { formatApiDate } from "../format";
import { isSetReviewed, ownedLabel, reviewedLabel, setProgress } from "../progress";
import { listsHref, swipeHref } from "../routes";
import { useBinder } from "../state";
import { BackupActions } from "./Backup";
import { IconLists } from "./Icons";

export function SetPicker() {
  const { decisions, saveError } = useBinder();
  const later = laterEraNames();

  return (
    <div className="screen">
      <header className="topbar picker-bar">
        <div className="wordmark">
          <p className="brand">Binder</p>
          <h1>Black &amp; White</h1>
        </div>
        <a className="icon-btn" href={listsHref("want")} aria-label="Wishlist, owned, and passed">
          <IconLists />
        </a>
      </header>
      <div className="scroll picker-scroll">
        {saveError && <p className="banner">{saveError}</p>}
        <p className="lede">One card at a time. Right to want it, left to pass, up if it's already in your binder.</p>
        {enabledEras().map((era) => (
          <section key={era.id} className="era">
            {era.sets.length === 0 && <p className="fine">No sets added yet. Paste verified set IDs in the catalog and flip this era on.</p>}
            <div className="set-list">
              {era.sets.map((set) => {
                const progress = setProgress(decisions, set.total, set.id);
                const done = isSetReviewed(progress);
                return (
                  <a
                    key={set.id}
                    className={done ? "set-card is-done" : "set-card"}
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
                          {done && <span className="done-mark">Done</span>}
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
                        <p className="set-stat">{reviewedLabel(progress)}</p>
                        <div className={done ? "meter reviewed complete" : "meter reviewed"} aria-hidden="true">
                          <span style={{ width: `${progress.reviewedPct}%` }} />
                        </div>
                      </div>
                      <div>
                        <p className={progress.ownedPct == null ? "set-stat quiet" : "set-stat"}>{ownedLabel(progress)}</p>
                        {progress.ownedPct != null && (
                          <div className="meter owned" aria-hidden="true">
                            <span style={{ width: `${progress.ownedPct}%` }} />
                          </div>
                        )}
                      </div>
                    </div>
                  </a>
                );
              })}
            </div>
          </section>
        ))}
        <p className="later">
          {later.join(", ")} are in the catalog and switched off. Add their verified set IDs to bring them in.
        </p>
        <BackupActions />
      </div>
    </div>
  );
}
