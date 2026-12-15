import { useEffect, useSyncExternalStore } from "react";
import type { SetDefinition } from "./types";

const API = "https://api.pokemontcg.io/v2/sets";
const CACHE_KEY = "binder.sets.v1";
const TTL_MS = 1000 * 60 * 60 * 18;

export type RemoteEras = {
  xy: SetDefinition[];
  sm: SetDefinition[];
};

type CacheBlob = { v: 1; fetchedAt: number } & RemoteEras;

export type EraGroup = {
  id: "sm" | "xy" | "bw";
  name: string;
  sets: SetDefinition[];
};

type Snapshot = RemoteEras & {
  loading: boolean;
  error: string | null;
};

const empty: RemoteEras = { xy: [], sm: [] };

let remote: RemoteEras = empty;
let loading = true;
let error: string | null = null;
let snapshot: Snapshot = { ...empty, loading: true, error: null };
let started = false;
const listeners = new Set<() => void>();

function storage(): Storage | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function asCount(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}

export function mapApiSet(raw: unknown): SetDefinition | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id = asText(row.id);
  const name = asText(row.name);
  if (!id || !name) return null;
  const images = row.images && typeof row.images === "object" ? (row.images as Record<string, unknown>) : {};
  const printedTotal = asCount(row.printedTotal);
  const total = asCount(row.total) || printedTotal;
  return {
    id,
    name,
    series: asText(row.series),
    ptcgoCode: asText(row.ptcgoCode) || id.toUpperCase(),
    releaseDate: asText(row.releaseDate),
    printedTotal: printedTotal || total,
    total,
    symbol: asText(images.symbol) || `https://images.pokemontcg.io/${id}/symbol.png`,
    logo: asText(images.logo) || `https://images.pokemontcg.io/${id}/logo.png`,
  };
}

/** Oldest first. YYYY/MM/DD sorts as text. Same-day sets stay in id order. */
export function sortByRelease(sets: SetDefinition[]): SetDefinition[] {
  return [...sets].sort((a, b) => a.releaseDate.localeCompare(b.releaseDate) || a.id.localeCompare(b.id));
}

export function displayEras(bw: SetDefinition[], xy: SetDefinition[], sm: SetDefinition[]): EraGroup[] {
  return [
    { id: "sm", name: "Sun & Moon", sets: sm },
    { id: "xy", name: "XY", sets: xy },
    { id: "bw", name: "Black & White", sets: bw },
  ];
}

function readCache(): CacheBlob | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheBlob;
    if (parsed?.v !== 1 || !Array.isArray(parsed.xy) || !Array.isArray(parsed.sm)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(next: RemoteEras) {
  const store = storage();
  if (!store) return;
  const blob: CacheBlob = { v: 1, fetchedAt: Date.now(), ...next };
  try {
    store.setItem(CACHE_KEY, JSON.stringify(blob));
  } catch {
    /* the set list is optional; decisions stay in binder.v1 */
  }
}

function publish() {
  snapshot = { xy: remote.xy, sm: remote.sm, loading, error };
  listeners.forEach((listener) => listener());
}

function apply(next: RemoteEras, nextError: string | null, nextLoading: boolean) {
  remote = next;
  error = nextError;
  loading = nextLoading;
  publish();
}

function apiKey(): string | undefined {
  const key = import.meta.env.VITE_POKEMONTCG_API_KEY;
  return typeof key === "string" && key ? key : undefined;
}

async function fetchSeries(series: string): Promise<SetDefinition[]> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const key = apiKey();
  if (key) headers["X-Api-Key"] = key;
  const sets: SetDefinition[] = [];
  let page = 1;
  let total = Number.POSITIVE_INFINITY;
  while (sets.length < total && page <= 4) {
    const params = new URLSearchParams({
      q: `series:"${series}"`,
      orderBy: "releaseDate",
      pageSize: "250",
      page: String(page),
    });
    let lastError: unknown;
    let payload: { data?: unknown[]; totalCount?: number } | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const response = await fetch(`${API}?${params}`, { headers });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        payload = (await response.json()) as { data?: unknown[]; totalCount?: number };
        break;
      } catch (err) {
        lastError = err;
        await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
      }
    }
    if (!payload) throw lastError instanceof Error ? lastError : new Error("Couldn't load sets");
    const batch = (payload.data ?? []).map(mapApiSet).filter((set): set is SetDefinition => set != null);
    total = payload.totalCount ?? batch.length;
    sets.push(...batch);
    if (batch.length === 0) break;
    page += 1;
  }
  const unique = new Map<string, SetDefinition>();
  for (const set of sortByRelease(sets)) unique.set(set.id, set);
  return [...unique.values()];
}

async function refresh() {
  const [smResult, xyResult] = await Promise.allSettled([fetchSeries("Sun & Moon"), fetchSeries("XY")]);
  const sm = smResult.status === "fulfilled" ? smResult.value : remote.sm;
  const xy = xyResult.status === "fulfilled" ? xyResult.value : remote.xy;
  const failed = smResult.status === "rejected" || xyResult.status === "rejected";
  const next = { sm, xy };
  const hasAny = sm.length > 0 || xy.length > 0;
  apply(next, failed && !hasAny ? "Couldn't load sets from the Pokémon TCG API." : null, false);
  if (smResult.status === "fulfilled" && xyResult.status === "fulfilled") writeCache(next);
}

function hydrate() {
  const cached = readCache();
  if (!cached) {
    apply(empty, null, true);
    return false;
  }
  const fresh = Date.now() - cached.fetchedAt < TTL_MS;
  apply({ xy: cached.xy, sm: cached.sm }, null, false);
  return fresh;
}

export function ensureEraSets() {
  if (started) return;
  started = true;
  const fresh = hydrate();
  if (!fresh) void refresh();
}

export function findRemoteSet(id: string): SetDefinition | undefined {
  return remote.sm.find((set) => set.id === id) ?? remote.xy.find((set) => set.id === id);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): Snapshot {
  return snapshot;
}

export function useEraCatalog(): Snapshot {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  useEffect(() => {
    ensureEraSets();
  }, []);
  return snap;
}
