import { getSet } from "./catalog";
import { normalizeCard, sortCards } from "./cards";
import type { Card, CardSet } from "./types";

const API = "https://api.pokemontcg.io/v2";
const SELECT = [
  "id",
  "name",
  "supertype",
  "subtypes",
  "hp",
  "types",
  "evolvesFrom",
  "rules",
  "ancientTrait",
  "abilities",
  "attacks",
  "weaknesses",
  "resistances",
  "retreatCost",
  "set",
  "number",
  "artist",
  "rarity",
  "images",
  "tcgplayer",
  "cardmarket",
].join(",");

const CACHE_PREFIX = "binder.cards.v1.";
const TTL_MS = 1000 * 60 * 60 * 18;

type CacheBlob = { v: 1; fetchedAt: number; cards: Card[] };

const memory = new Map<string, CacheBlob>();
const inflight = new Map<string, Promise<Card[]>>();
let persistCards = true;

export type LoadResult = {
  cards: Card[];
  savedAt: number;
  stale: boolean;
  error: string | null;
};

export function readCache(setId: string): CacheBlob | null {
  const cached = memory.get(setId);
  if (cached) return cached;
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + setId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheBlob;
    if (parsed?.v !== 1 || !Array.isArray(parsed.cards)) return null;
    memory.set(setId, parsed);
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(setId: string, cards: Card[], fetchedAt: number) {
  const blob: CacheBlob = { v: 1, fetchedAt, cards };
  memory.set(setId, blob);
  if (!persistCards) return;
  try {
    localStorage.setItem(CACHE_PREFIX + setId, JSON.stringify(blob));
  } catch {
    persistCards = false;
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

export function apiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 429) {
      return "The free Pokémon TCG API rate limit was hit. Add an API key in .env or try again in a minute. Sets you already opened stay on this phone.";
    }
    return "The Pokémon TCG API didn't respond. Check your connection and try again.";
  }
  if (error instanceof DOMException && error.name === "AbortError") return "Cancelled.";
  return "The Pokémon TCG API didn't respond. Check your connection and try again.";
}

class ApiError extends Error {
  status: number;
  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

async function fetchJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const key = import.meta.env.VITE_POKEMONTCG_API_KEY;
  if (key) headers["X-Api-Key"] = key;
  let lastError: unknown;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    try {
      const timeout = AbortSignal.timeout(12000);
      const response = await fetch(url, {
        headers,
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
      if (response.ok) return response.json();
      if (response.status === 429 || response.status >= 500) {
        lastError = new ApiError(response.status);
        await sleep(400 * 2 ** attempt, signal);
        continue;
      }
      throw new ApiError(response.status);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      if (error instanceof ApiError && error.status < 500 && error.status !== 429) throw error;
      lastError = error instanceof ApiError ? error : new ApiError(503);
      await sleep(400 * 2 ** attempt, signal);
    }
  }
  throw lastError instanceof Error ? lastError : new ApiError(503);
}

function withAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}

async function fetchSetCards(setId: string, signal?: AbortSignal): Promise<Card[]> {
  const known = getSet(setId);
  const fallback: CardSet = {
    id: setId,
    name: known?.name ?? setId,
    series: known?.series ?? "",
    printedTotal: known?.printedTotal ?? 0,
    total: known?.total ?? 0,
    releaseDate: known?.releaseDate ?? "",
  };
  const cards: Card[] = [];
  let page = 1;
  let total = Number.POSITIVE_INFINITY;
  while (cards.length < total && page <= 8) {
    const params = new URLSearchParams({
      q: `set.id:${setId}`,
      pageSize: "250",
      page: String(page),
      select: SELECT,
    });
    const payload = (await fetchJson(`${API}/cards?${params}`, signal)) as {
      data?: unknown[];
      totalCount?: number;
    };
    const batch = payload.data ?? [];
    total = payload.totalCount ?? batch.length;
    for (const raw of batch) {
      const card = normalizeCard(raw, fallback);
      if (card) cards.push(card);
    }
    if (batch.length === 0) break;
    page += 1;
  }
  const unique = new Map<string, Card>();
  for (const card of sortCards(cards)) unique.set(card.id, card);
  return [...unique.values()];
}

export async function loadSet(setId: string, options?: { force?: boolean; signal?: AbortSignal }): Promise<LoadResult> {
  const force = options?.force ?? false;
  const cached = readCache(setId);
  const fresh = cached != null && !force && Date.now() - cached.fetchedAt < TTL_MS;
  if (fresh && cached) return { cards: cached.cards, savedAt: cached.fetchedAt, stale: false, error: null };

  try {
    let request = inflight.get(setId);
    if (!request) {
      request = fetchSetCards(setId)
        .then((cards) => {
          writeCache(setId, cards, Date.now());
          return cards;
        })
        .finally(() => inflight.delete(setId));
      inflight.set(setId, request);
    }
    const cards = await withAbort(request, options?.signal);
    const saved = readCache(setId);
    return { cards, savedAt: saved?.fetchedAt ?? Date.now(), stale: false, error: null };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    if (cached) return { cards: cached.cards, savedAt: cached.fetchedAt, stale: true, error: apiErrorMessage(error) };
    throw error;
  }
}

const prefetched = new Set<string>();

export function prefetchImages(urls: string[]) {
  for (const url of urls) {
    if (!url || prefetched.has(url)) continue;
    prefetched.add(url);
    const image = new Image();
    image.decoding = "async";
    image.src = url;
  }
}
