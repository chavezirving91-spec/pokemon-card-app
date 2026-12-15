import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { prefetchImages } from "../api";
import { cardMatchesFilter, headlinePrice, rarityKey, rarityRank } from "../cards";
import { getSet } from "../catalog";
import { useEraCatalog } from "../eraSets";
import { cardAfter, initialCard } from "../deck";
import { TAP_SLOP_PX, isCardTap } from "../gesture";
import { formatAgo, money } from "../format";
import { useSetCards } from "../hooks";
import { listsHref, setsHref } from "../routes";
import { ownedLabel, setProgress } from "../progress";
import { valueSignal } from "../value";
import { useBinder } from "../state";
import type { Card, Status } from "../types";
import { IconBack, IconDetails, IconLists, IconOwn, IconPass, IconUndo, IconWant } from "./Icons";
import { Profile } from "./Profile";

const SPARKS: Array<[number, number]> = [
  [-78, -46],
  [74, -38],
  [-36, -86],
  [48, -78],
  [-96, 8],
  [92, 18],
  [-18, -96],
  [22, -58],
  [8, -40],
  [-58, 28],
];

type Dir = "left" | "right" | "up";

function statusFromDir(dir: Dir): Status {
  if (dir === "left") return "pass";
  if (dir === "right") return "want";
  return "own";
}

function vibrate(status: Status) {
  if (typeof navigator.vibrate !== "function") return;
  if (status === "want") navigator.vibrate([12, 36, 14]);
  else if (status === "own") navigator.vibrate(12);
  else navigator.vibrate(6);
}

export function SwipeScreen({ setId, focusCardId }: { setId: string; focusCardId: string | null }) {
  const known = getSet(setId);
  const eras = useEraCatalog();
  const { cards, loading, error, stale, savedAt, reload } = useSetCards(setId);
  const { decisions, settings, setStatus, undo, updateSettings, canUndo } = useBinder();
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [burst, setBurst] = useState<{ name: string; price: string; at: number } | null>(null);
  const [live, setLive] = useState("");

  const ordered = useMemo(() => {
    if (!cards) return [];
    return cards.filter((card) => cardMatchesFilter(card, settings.rarityMode, settings.pickedRarities));
  }, [cards, settings.rarityMode, settings.pickedRarities]);

  const orderedRef = useRef(ordered);
  orderedRef.current = ordered;
  const decisionsRef = useRef(decisions);
  decisionsRef.current = decisions;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const frameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const locked = useRef(false);
  const mounted = useRef(true);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    dx: number;
    dy: number;
    t: number;
    onCard: boolean;
    tracking: boolean;
  } | null>(null);

  const initKey = `${setId}|${settings.skipSwiped}|${settings.rarityMode}|${settings.pickedRarities.join(",")}`;
  const ready = cards != null;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const ids = orderedRef.current.map((item) => item.id);
    const query = location.hash.includes("?") ? location.hash.slice(location.hash.indexOf("?") + 1) : "";
    const fromUrl = new URLSearchParams(query).get("card");
    const focus = fromUrl || (query ? focusCardId : null);
    setCurrentId((current) => {
      const skip = settingsRef.current.skipSwiped;
      const decided = decisionsRef.current;
      if (current && ids.includes(current) && (!skip || !decided[current])) return current;
      if (!current && focus && ids.includes(focus)) return focus;
      return initialCard(ids, decided, null, skip);
    });
  }, [initKey, ready, focusCardId, setId]);

  useEffect(() => {
    if (!burst) return;
    const timer = window.setTimeout(() => setBurst(null), 780);
    return () => window.clearTimeout(timer);
  }, [burst]);

  const card = ordered.find((item) => item.id === currentId) ?? null;
  const cardRef = useRef<Card | null>(card);
  cardRef.current = card;

  const nextCard = useMemo(() => {
    if (!card) return null;
    const nextId = cardAfter(
      ordered.map((item) => item.id),
      decisions,
      card.id,
      settings.skipSwiped,
    );
    return ordered.find((item) => item.id === nextId) ?? null;
  }, [card, ordered, decisions, settings.skipSwiped]);

  useEffect(() => {
    if (!card) return;
    const index = ordered.findIndex((item) => item.id === card.id);
    const urls = ordered.slice(index + 1, index + 4).flatMap((item) => [item.images.large, item.images.small]);
    prefetchImages(urls);
  }, [card, ordered]);

  function applyDecision(status: Status) {
    const current = cardRef.current;
    if (!current) return;
    const ids = orderedRef.current.map((item) => item.id);
    const nextDecisions = {
      ...decisionsRef.current,
      [current.id]: { status, setId: current.set.id, at: Date.now() },
    };
    const next = cardAfter(ids, nextDecisions, current.id, settingsRef.current.skipSwiped);
    setStatus(current.id, current.set.id, status);
    if (!settingsRef.current.seenSwipeHint) updateSettings({ seenSwipeHint: true });
    const headline = headlinePrice(current);
    const price = headline ? money(headline.amount) : "";
    if (status === "want") setBurst({ name: current.name, price, at: Date.now() });
    const label = status === "want" ? "wishlist" : status === "own" ? "owned" : "passed";
    setLive(`${current.name} added to ${label}${price ? `, ${price}` : ""}.`);
    vibrate(status);
    if (location.hash.includes("?")) history.replaceState(null, "", `#/set/${encodeURIComponent(setId)}`);
    setCurrentId(next);
  }

  async function commit(dir: Dir) {
    if (locked.current || !cardRef.current) return;
    locked.current = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = frameRef.current;
    if (el) {
      el.style.setProperty("--o-want", dir === "right" ? "1" : "0");
      el.style.setProperty("--o-pass", dir === "left" ? "1" : "0");
      el.style.setProperty("--o-own", dir === "up" ? "1" : "0");
      if (!reduce) {
        const x = dir === "left" ? "-140%" : dir === "right" ? "140%" : "0px";
        const y = dir === "up" ? "-130%" : "28px";
        const rot = dir === "left" ? -16 : dir === "right" ? 14 : -4;
        el.style.transition = "transform 260ms ease-in";
        el.style.transform = `translate(${x}, ${y}) rotate(${rot}deg)`;
        await new Promise((resolve) => window.setTimeout(resolve, 240));
      }
    }
    if (!mounted.current) return;
    applyDecision(statusFromDir(dir));
    locked.current = false;
  }

  function snapBack() {
    const el = frameRef.current;
    if (!el) return;
    el.style.transition = "transform 180ms ease";
    el.style.transform = "translate(0px, 0px) rotate(0deg)";
    el.style.setProperty("--o-want", "0");
    el.style.setProperty("--o-pass", "0");
    el.style.setProperty("--o-own", "0");
  }

  function revealProfile() {
    snapBack();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    profileRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (locked.current || event.button !== 0) return;
    const target = event.target;
    if (target instanceof Element && target.closest("button, a")) return;
    const frame = frameRef.current;
    const stage = stageRef.current;
    if (!frame || !stage) return;
    const onCard = target instanceof Element && Boolean(target.closest(".photo-frame.top"));
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      dx: 0,
      dy: 0,
      t: performance.now(),
      onCard,
      tracking: false,
    };
    stage.setPointerCapture(event.pointerId);
    frame.style.transition = "none";
    // Pointer events fire immediately on iOS. Swallowing the gesture here keeps the
    // compatibility click from opening details a second time.
    event.preventDefault();
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    current.dx = dx;
    current.dy = dy;
    if (!current.tracking && Math.hypot(dx, dy) < TAP_SLOP_PX) return;
    current.tracking = true;
    const el = frameRef.current;
    if (!el) return;
    el.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 18}deg)`;
    el.style.setProperty("--o-want", String(Math.max(0, Math.min(1, dx / 96))));
    el.style.setProperty("--o-pass", String(Math.max(0, Math.min(1, -dx / 96))));
    el.style.setProperty("--o-own", String(Math.max(0, Math.min(1, -dy / 96))));
  }

  function finishPointer(event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    if (cancelled) {
      snapBack();
      return;
    }
    const { dx, dy, onCard, t } = current;
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    if (ay > 72 && ay > ax && dy < 0) void commit("up");
    else if (ax > 84 && ax > ay && dx > 0) void commit("right");
    else if (ax > 84 && ax > ay && dx < 0) void commit("left");
    else if (dy > 64 && dy > ax) revealProfile();
    else if (onCard && isCardTap(dx, dy, performance.now() - t)) revealProfile();
    else snapBack();
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    finishPointer(event, false);
  }

  function onPointerCancel(event: ReactPointerEvent<HTMLDivElement>) {
    finishPointer(event, true);
  }

  function onUndo() {
    if (locked.current) return;
    const restored = undo();
    if (!restored) return;
    setLive("Undid the last change.");
    if (restored.setId === setId && orderedRef.current.some((item) => item.id === restored.cardId)) {
      setCurrentId(restored.cardId);
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
      if (event.key === "ArrowLeft") void commit("left");
      else if (event.key === "ArrowRight") void commit("right");
      else if (event.key === "ArrowUp") {
        event.preventDefault();
        void commit("up");
      } else if (event.key === "Backspace" || (event.key === "z" && !event.metaKey && !event.ctrlKey)) onUndo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!known) {
    return (
      <div className="screen swipe-screen">
        <p className="end-copy">
          {eras.loading ? (
            "Opening this set…"
          ) : (
            <>
              That set isn't in this version of Binder. <a href={setsHref()}>Back to sets</a>
            </>
          )}
        </p>
      </div>
    );
  }

  const owned = ownedLabel(setProgress(decisions, known.total, setId));
  const remaining = settings.skipSwiped
    ? ordered.filter((item) => !decisions[item.id] || item.id === currentId).length
    : currentId
      ? ordered.length - Math.max(0, ordered.findIndex((item) => item.id === currentId))
      : 0;
  const decision = card ? decisions[card.id] : undefined;
  const rarities = rarityChoices(cards ?? []);
  const showSkeleton = !cards && loading;
  const finished = cards != null && !card && !showSkeleton && !error;

  return (
    <div className="screen swipe-screen">
      <header className="topbar">
        <a className="icon-btn" href={setsHref()} aria-label="All sets">
          <IconBack />
        </a>
        <div className="topbar-title">
          <h1>{known.name}</h1>
          <p>
            {owned}
            {remaining > 0 ? ` · ${remaining} left` : ""}
          </p>
        </div>
        <a className="icon-btn" href={listsHref("want")} aria-label="Wishlist, owned, and passed">
          <IconLists />
        </a>
      </header>

      <div className="filters">
        <button type="button" aria-pressed={settings.rarityMode === "all"} onClick={() => updateSettings({ rarityMode: "all" })}>
          All
        </button>
        <button
          type="button"
          aria-pressed={settings.rarityMode === "holo"}
          onClick={() => updateSettings({ rarityMode: settings.rarityMode === "holo" ? "all" : "holo" })}
        >
          Holos+
        </button>
        <button type="button" aria-pressed={settings.rarityMode === "pick"} onClick={() => setSheetOpen(true)}>
          Rarity
        </button>
        <button
          type="button"
          className="switch"
          aria-pressed={settings.skipSwiped}
          onClick={() => updateSettings({ skipSwiped: !settings.skipSwiped })}
        >
          New only
        </button>
      </div>

      {stale && error && (
        <p className="banner">
          Showing cards saved {savedAt ? formatAgo(savedAt) : "earlier"}. {error}
        </p>
      )}

      <div className="scroll" data-testid="swipe-scroll">
        {showSkeleton && (
          <>
            <div className="stage">
              <div className="stack">
                <div className="photo-frame skeleton" />
              </div>
            </div>
            <div className="profile">
              <div className="skel-line" />
              <div className="skel-price" />
            </div>
          </>
        )}

        {!showSkeleton && error && !cards && (
          <div className="end">
            <h2>Couldn't open this set</h2>
            <p>{error}</p>
            <button type="button" className="text-btn" onClick={reload}>
              Try again
            </button>
          </div>
        )}

        {card && (
          <>
            <div
              className="stage"
              data-testid="swipe-stage"
              ref={stageRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerCancel}
            >
              <div className="stack" data-testid="card-stack">
                {nextCard && (
                  <div className="photo-frame under" aria-hidden="true">
                    <img src={nextCard.images.large || nextCard.images.small} alt="" />
                  </div>
                )}
                <div key={card.id} ref={frameRef} className="photo-frame top" data-testid="card-frame">
                  <img
                    src={card.images.large || card.images.small}
                    alt={`${card.name}, ${card.set.name}`}
                    draggable={false}
                    decoding="async"
                    fetchPriority="high"
                    onError={(event) => {
                      const img = event.currentTarget;
                      if (card.images.small && img.src !== card.images.small) img.src = card.images.small;
                    }}
                  />
                  <span className="stamp stamp-want">Want</span>
                  <span className="stamp stamp-pass">Pass</span>
                  <span className="stamp stamp-own">Own</span>
                  {decision && <span className={`ribbon ribbon-${decision.status}`}>{ribbonLabel(decision.status)}</span>}
                  <ValueMarks card={card} />
                  {!settings.seenSwipeHint && !decision && (
                    <p className="coach">
                      Right want · left pass · up own
                      <span>Tap card for details</span>
                    </p>
                  )}
                </div>
              </div>
            </div>
            <div className="profile-slot" ref={profileRef}>
              <Profile card={card} />
            </div>
          </>
        )}

        {finished && (
          <div className="end" data-testid="end-of-deck">
            <h2>{ordered.length === 0 ? "No cards in this filter" : "That's the set"}</h2>
            <p>
              {ordered.length === 0
                ? "Try all rarities, or turn off Holos+."
                : settings.skipSwiped
                  ? "Every card in this view already has a home. Review them, or open your lists."
                  : "You're at the end. Start over to walk the set again."}
            </p>
            <div className="end-actions">
              {ordered.length === 0 ? (
                <button type="button" className="text-btn" onClick={() => updateSettings({ rarityMode: "all" })}>
                  Show all cards
                </button>
              ) : settings.skipSwiped ? (
                <button type="button" className="text-btn" onClick={() => updateSettings({ skipSwiped: false })}>
                  Review the set
                </button>
              ) : (
                <button type="button" className="text-btn" onClick={() => setCurrentId(ordered[0]?.id ?? null)}>
                  Start over
                </button>
              )}
              <a className="text-btn" href={listsHref("want")}>
                Wishlist
              </a>
            </div>
          </div>
        )}
      </div>

      <div className="actions">
        <button type="button" className="act pass" disabled={!card} onClick={() => void commit("left")} data-testid="pass">
          <span className="circle">
            <IconPass />
          </span>
          <span>Pass</span>
        </button>
        <button type="button" className="act undo" disabled={!canUndo} onClick={onUndo} data-testid="undo">
          <span className="circle">
            <IconUndo />
          </span>
          <span>Undo</span>
        </button>
        <button type="button" className="act details" disabled={!card} onClick={revealProfile} data-testid="card-details">
          <span className="circle">
            <IconDetails />
          </span>
          <span>Details</span>
        </button>
        <button type="button" className="act own" disabled={!card} onClick={() => void commit("up")} data-testid="own">
          <span className="circle">
            <IconOwn />
          </span>
          <span>Own</span>
        </button>
        <button type="button" className="act want" disabled={!card} onClick={() => void commit("right")} data-testid="want">
          <span className="circle">
            <IconWant />
          </span>
          <span>Want</span>
        </button>
      </div>

      <div className="sr" aria-live="polite">
        {live}
      </div>

      {burst && (
        <div className="burst" key={burst.at} aria-hidden="true">
          {SPARKS.map(([x, y], index) => (
            <i key={index} className="spark" style={{ ["--dx" as string]: `${x}px`, ["--dy" as string]: `${y}px` }} />
          ))}
          <div className="burst-copy">
            <strong>Wanted</strong>
            <em>
              {burst.name}
              {burst.price ? ` · ${burst.price}` : ""}
            </em>
          </div>
        </div>
      )}

      {sheetOpen && (
        <div className="sheet-backdrop" role="presentation" onClick={() => setSheetOpen(false)}>
          <div
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rarity-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="grabber" />
            <h2 id="rarity-title">Rarity</h2>
            <p className="fine ink">Pick one or more. Holos+ is the shortcut for holos and secret rares.</p>
            <div className="rarity-list">
              {rarities.map(([rarity, count]) => {
                const on = settings.rarityMode === "pick" && settings.pickedRarities.includes(rarity);
                return (
                  <button
                    type="button"
                    key={rarity}
                    aria-pressed={on}
                    onClick={() => {
                      const picked = settings.pickedRarities.includes(rarity)
                        ? settings.pickedRarities.filter((item) => item !== rarity)
                        : [...settings.pickedRarities, rarity];
                      updateSettings({ rarityMode: picked.length ? "pick" : "all", pickedRarities: picked });
                    }}
                  >
                    <span>{rarity}</span>
                    <span>{count}</span>
                  </button>
                );
              })}
            </div>
            <button type="button" className="sheet-btn" onClick={reload}>
              Refresh prices
            </button>
            <button type="button" className="sheet-btn solid" onClick={() => setSheetOpen(false)}>
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ValueMarks({ card }: { card: Card }) {
  const signal = valueSignal(card);
  if (!signal || (!signal.tier && !signal.sleeper)) return null;
  const tierLabel = signal.tier === "chase" ? "$$$ Chase" : signal.tier === "double" ? "$$" : signal.tier === "dollar" ? "$" : null;
  return (
    <div className="value-marks" data-testid="value-badge">
      {tierLabel && (
        <span className={`value-badge tier-${signal.tier}`}>
          <span>{tierLabel}</span>
          <span className="value-price">Raw {money(signal.amount)}</span>
        </span>
      )}
      {signal.sleeper && <span className="sleeper-tag">Sleeper</span>}
    </div>
  );
}

function ribbonLabel(status: Status): string {
  if (status === "want") return "Wishlist";
  if (status === "own") return "Owned";
  return "Passed";
}

function rarityChoices(cards: Card[]): Array<[string, number]> {
  const counts = new Map<string, number>();
  for (const card of cards) {
    const key = rarityKey(card);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => rarityRank(a[0]) - rarityRank(b[0]) || a[0].localeCompare(b[0]));
}
