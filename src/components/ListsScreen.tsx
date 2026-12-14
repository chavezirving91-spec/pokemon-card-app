import { useMemo, useState } from "react";
import { compareCardNumber, formatCardNumber, headlinePrice, sumHeadlines } from "../cards";
import { enabledSets, getSet } from "../catalog";
import { money } from "../format";
import { useSets } from "../hooks";
import { listsHref, setsHref, swipeHref, type Tab } from "../routes";
import { countStatuses } from "../storage";
import { useBinder } from "../state";
import type { Card, Status } from "../types";
import { BackupActions } from "./Backup";
import { IconBack, IconUndo } from "./Icons";

type SortMode = "number" | "price-desc" | "price-asc";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "want", label: "Wishlist" },
  { id: "own", label: "Owned" },
  { id: "pass", label: "Passed" },
];

export function ListsScreen({ tab }: { tab: Tab }) {
  const { decisions, setStatus, undo, canUndo } = useBinder();
  const [sort, setSort] = useState<SortMode>("number");
  const [query, setQuery] = useState("");
  const [focusSet, setFocusSet] = useState<string>("all");
  const [openId, setOpenId] = useState<string | null>(null);

  const setIds = useMemo(() => {
    const ids = new Set<string>();
    for (const decision of Object.values(decisions)) {
      if (decision.status === tab) ids.add(decision.setId);
    }
    return [...ids];
  }, [decisions, tab]);

  const { byId, loadingIds, errors, reload } = useSets(setIds);
  const catalog = enabledSets();
  const setOrder = useMemo(() => new Map(catalog.map((set, index) => [set.id, index])), [catalog]);

  const cardIndex = useMemo(() => {
    const map = new Map<string, Card>();
    for (const cards of Object.values(byId)) {
      for (const card of cards) map.set(card.id, card);
    }
    return map;
  }, [byId]);

  const tabCards = useMemo(() => {
    const list: Card[] = [];
    for (const [id, decision] of Object.entries(decisions)) {
      if (decision.status !== tab) continue;
      const card = cardIndex.get(id);
      if (card) list.push(card);
    }
    return list;
  }, [decisions, tab, cardIndex]);

  const totals = sumHeadlines(tabCards);
  const tabCount = countStatuses(decisions)[tab];
  const needle = query.trim().toLowerCase();

  const rows = useMemo(() => {
    const list = tabCards.filter((card) => {
      if (focusSet !== "all" && card.set.id !== focusSet) return false;
      if (!needle) return true;
      return card.name.toLowerCase().includes(needle) || card.number.toLowerCase().includes(needle);
    });
    list.sort((a, b) => {
      if (sort !== "number") {
        const left = headlinePrice(a)?.amount;
        const right = headlinePrice(b)?.amount;
        if (left == null && right != null) return 1;
        if (right == null && left != null) return -1;
        if (left != null && right != null && left !== right) return sort === "price-desc" ? right - left : left - right;
      }
      const setDiff = (setOrder.get(a.set.id) ?? 99) - (setOrder.get(b.set.id) ?? 99);
      if (setDiff) return setDiff;
      return compareCardNumber(a.number, b.number);
    });
    return list;
  }, [tabCards, focusSet, needle, sort, setOrder]);

  const open = openId ? cardIndex.get(openId) ?? null : null;
  const openStatus = openId ? decisions[openId]?.status : undefined;
  const stillLoading = loadingIds.length > 0;
  const heroLabel = tab === "want" ? "Wishlist market value" : tab === "own" ? "Shelf value" : "Passed";
  const heroValue = tab === "pass" ? String(tabCount) : money(totals.total);

  return (
    <div className="screen">
      <header className="topbar">
        <a className="icon-btn" href={setsHref()} aria-label="All sets">
          <IconBack />
        </a>
        <div className="topbar-title">
          <h1>Your lists</h1>
          <p>
            {tabCount} {tab === "want" ? "wanted" : tab === "own" ? "owned" : "passed"}
          </p>
        </div>
        <button type="button" className="icon-btn" disabled={!canUndo} onClick={() => undo()} aria-label="Undo last change">
          <IconUndo />
        </button>
      </header>

      <div className="scroll lists-scroll">
        <section className="hero">
          <h2 className="kicker light">{heroLabel}</h2>
          <p className="hero-price" data-testid="wishlist-total">
            {heroValue}
          </p>
          {tab === "pass" ? (
            <p className="hero-note">
              {totals.priced > 0 ? `Passed on ${money(totals.total)} of TCGplayer market.` : "Cards you swipe left land here."}
            </p>
          ) : (
            <p className="hero-note">
              {totals.priced} priced
              {totals.unpriced > 0 ? ` · ${totals.unpriced} without a market price` : ""}
              {totals.usedFallback > 0 ? ` · ${totals.usedFallback} using mid or low` : ""}
              {stillLoading ? " · still loading sets" : ""}
            </p>
          )}
          <p className="fine light">
            TCGplayer market for the usual printing. Reverse holos and Cardmarket euros stay off this total.
          </p>
        </section>

        <nav className="tabs" aria-label="Lists">
          {TABS.map((item) => (
            <a key={item.id} href={listsHref(item.id)} aria-current={item.id === tab ? "page" : undefined}>
              {item.label}
            </a>
          ))}
        </nav>

        <div className="set-chips" role="list">
          <button type="button" aria-pressed={focusSet === "all"} onClick={() => setFocusSet("all")}>
            <b>All sets</b>
            <span>
              Owned {countStatuses(decisions).own}, Want {countStatuses(decisions).want}
            </span>
          </button>
          {catalog.map((set) => {
            const counts = countStatuses(decisions, set.id);
            return (
              <button
                key={set.id}
                type="button"
                aria-pressed={focusSet === set.id}
                onClick={() => setFocusSet((current) => (current === set.id ? "all" : set.id))}
              >
                <b>{set.ptcgoCode}</b>
                <span>
                  Owned {counts.own}/{set.total}, Want {counts.want}
                </span>
              </button>
            );
          })}
        </div>

        <div className="sorts" role="group" aria-label="Sort">
          <button type="button" aria-pressed={sort === "number"} onClick={() => setSort("number")}>
            Set #
          </button>
          <button type="button" aria-pressed={sort === "price-desc"} onClick={() => setSort("price-desc")}>
            Price ↓
          </button>
          <button type="button" aria-pressed={sort === "price-asc"} onClick={() => setSort("price-asc")}>
            Price ↑
          </button>
        </div>

        <input
          className="search"
          type="search"
          placeholder="Search name or number"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search cards"
        />

        {loadingIds.map((id) => (
          <p key={id} className="fine light">
            Loading {getSet(id)?.name ?? id}…
          </p>
        ))}
        {Object.entries(errors).map(([id, message]) => (
          <p key={id} className="banner">
            Couldn't load {getSet(id)?.name ?? id}. {message}{" "}
            <button type="button" className="linkish" onClick={reload}>
              Retry
            </button>
          </p>
        ))}

        {tabCount === 0 && (
          <div className="end inset">
            <h2>{emptyTitle(tab)}</h2>
            <p>{emptyCopy(tab)}</p>
            <a className="text-btn" href={setsHref()}>
              Pick a set
            </a>
          </div>
        )}

        {tabCount > 0 && rows.length === 0 && !stillLoading && (
          <p className="fine light">Nothing in this search.</p>
        )}

        {sort === "number" ? (
          <GroupedRows rows={rows} onOpen={setOpenId} />
        ) : (
          <div className="rows">
            {rows.map((card) => (
              <CardRow key={card.id} card={card} onOpen={setOpenId} />
            ))}
          </div>
        )}

        <BackupActions />
      </div>

      {open && openStatus && (
        <div className="sheet-backdrop" role="presentation" onClick={() => setOpenId(null)}>
          <div
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="move-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="grabber" />
            <div className="move-head">
              <img src={open.images.small} alt="" />
              <div>
                <h2 id="move-title">{open.name}</h2>
                <p>
                  {open.set.name} · {formatCardNumber(open)}
                </p>
                <p className="move-price">{headlinePrice(open) ? money(headlinePrice(open)!.amount) : "No market price"}</p>
              </div>
            </div>
            {(["want", "own", "pass"] as Status[]).map((status) => (
              <button
                key={status}
                type="button"
                className="sheet-btn"
                aria-pressed={openStatus === status}
                onClick={() => {
                  setStatus(open.id, open.set.id, status);
                  setOpenId(null);
                }}
              >
                {status === "want" ? "Move to wishlist" : status === "own" ? "Mark owned" : "Move to passed"}
              </button>
            ))}
            <button
              type="button"
              className="sheet-btn"
              onClick={() => {
                setStatus(open.id, open.set.id, null);
                setOpenId(null);
              }}
            >
              Put back in the deck
            </button>
            <a className="sheet-btn link" href={swipeHref(open.set.id, open.id)}>
              Show in set
            </a>
            <button type="button" className="sheet-btn quiet" onClick={() => setOpenId(null)}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function GroupedRows({ rows, onOpen }: { rows: Card[]; onOpen: (id: string) => void }) {
  const { decisions } = useBinder();
  const groups: Array<{ setId: string; cards: Card[] }> = [];
  for (const card of rows) {
    const last = groups[groups.length - 1];
    if (!last || last.setId !== card.set.id) groups.push({ setId: card.set.id, cards: [card] });
    else last.cards.push(card);
  }
  return (
    <div className="groups">
      {groups.map((group) => {
        const set = getSet(group.setId);
        const counts = countStatuses(decisions, group.setId);
        const size = set?.total ?? group.cards.length;
        return (
          <section key={group.setId}>
            <h3>
              {set?.name ?? group.setId}
              <span>
                Owned {counts.own}/{size}, Want {counts.want}
              </span>
            </h3>
            <div className="rows">
              {group.cards.map((card) => (
                <CardRow key={card.id} card={card} onOpen={onOpen} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function CardRow({ card, onOpen }: { card: Card; onOpen: (id: string) => void }) {
  const headline = headlinePrice(card);
  return (
    <button type="button" className="row" onClick={() => onOpen(card.id)} data-testid={`row-${card.id}`}>
      <img src={card.images.small} alt="" />
      <span className="row-copy">
        <span className="row-name">{card.name}</span>
        <span className="row-meta">
          {card.set.name} · {formatCardNumber(card)}
          {card.rarity ? ` · ${card.rarity}` : ""}
        </span>
      </span>
      <span className="row-price">{headline ? money(headline.amount) : "—"}</span>
    </button>
  );
}

function emptyTitle(tab: Tab): string {
  if (tab === "want") return "Wishlist is empty";
  if (tab === "own") return "Nothing marked owned";
  return "No passes yet";
}

function emptyCopy(tab: Tab): string {
  if (tab === "want") return "Open a set and swipe right on the cards you want.";
  if (tab === "own") return "Swipe up, or tap Own, when a card is already in your binder.";
  return "Cards you swipe left land here, in case you change your mind.";
}
