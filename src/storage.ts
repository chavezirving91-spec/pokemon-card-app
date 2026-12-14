import type { BackupFile, DecisionRecord, HistoryEntry, Persisted, Settings, Status } from "./types";

export const STORAGE_KEY = "binder.v1";

const STATUSES: Status[] = ["want", "own", "pass"];

export function defaultSettings(): Settings {
  return {
    skipSwiped: true,
    rarityMode: "all",
    pickedRarities: [],
    seenSwipeHint: false,
  };
}

export function emptyPersisted(): Persisted {
  return { version: 1, decisions: {}, history: [], settings: defaultSettings() };
}

function isStatus(value: unknown): value is Status {
  return typeof value === "string" && STATUSES.includes(value as Status);
}

function sanitizeDecision(value: unknown): DecisionRecord | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (!isStatus(row.status)) return null;
  if (typeof row.setId !== "string" || row.setId.length === 0 || row.setId.length > 40) return null;
  const at = typeof row.at === "number" && Number.isFinite(row.at) ? row.at : Date.now();
  return { status: row.status, setId: row.setId, at };
}

export function sanitizeDecisions(value: unknown): Record<string, DecisionRecord> {
  if (!value || typeof value !== "object") return {};
  const decisions: Record<string, DecisionRecord> = {};
  for (const [cardId, record] of Object.entries(value as Record<string, unknown>)) {
    if (!cardId || cardId.length > 80) continue;
    const decision = sanitizeDecision(record);
    if (decision) decisions[cardId] = decision;
  }
  return decisions;
}

function sanitizeHistory(value: unknown): HistoryEntry[] {
  if (!Array.isArray(value)) return [];
  const history: HistoryEntry[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as Record<string, unknown>;
    if (typeof row.cardId !== "string" || !row.cardId) continue;
    const prev = row.prev == null ? null : sanitizeDecision(row.prev);
    if (row.prev != null && !prev) continue;
    history.push({ cardId: row.cardId, prev });
  }
  return history.slice(-40);
}

function sanitizeSettings(value: unknown): Settings {
  const base = defaultSettings();
  if (!value || typeof value !== "object") return base;
  const row = value as Record<string, unknown>;
  const mode = row.rarityMode;
  return {
    skipSwiped: typeof row.skipSwiped === "boolean" ? row.skipSwiped : base.skipSwiped,
    rarityMode: mode === "holo" || mode === "pick" || mode === "all" ? mode : base.rarityMode,
    pickedRarities: Array.isArray(row.pickedRarities)
      ? row.pickedRarities.filter((item) => typeof item === "string").slice(0, 40)
      : [],
    seenSwipeHint: typeof row.seenSwipeHint === "boolean" ? row.seenSwipeHint : false,
  };
}

export function normalizeState(raw: unknown): Persisted {
  const row = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    version: 1,
    decisions: sanitizeDecisions(row.decisions),
    history: sanitizeHistory(row.history),
    settings: sanitizeSettings(row.settings),
  };
}

export function loadPersisted(): Persisted {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyPersisted();
    return normalizeState(JSON.parse(raw));
  } catch {
    return emptyPersisted();
  }
}

export function savePersisted(state: Persisted): string | null {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return null;
  } catch {
    return "This browser blocked saving. Export a backup before you close the tab.";
  }
}

export type BackupResult = { ok: true; decisions: Record<string, DecisionRecord>; skipped: number } | { ok: false; error: string };

export function parseBackup(raw: unknown): BackupResult {
  if (!raw || typeof raw !== "object") return { ok: false, error: "That file isn't a Binder backup." };
  const row = raw as Record<string, unknown>;
  if (row.app != null && row.app !== "binder") return { ok: false, error: "That file isn't a Binder backup." };
  if (row.version != null && row.version !== 1) return { ok: false, error: "That backup is from a newer Binder." };
  if (!row.decisions || typeof row.decisions !== "object") return { ok: false, error: "That backup has no card lists." };
  const incoming = row.decisions as Record<string, unknown>;
  const decisions = sanitizeDecisions(incoming);
  const skipped = Object.keys(incoming).length - Object.keys(decisions).length;
  return { ok: true, decisions, skipped };
}

export function buildBackup(decisions: Record<string, DecisionRecord>): BackupFile {
  return {
    app: "binder",
    version: 1,
    exportedAt: new Date().toISOString(),
    decisions,
  };
}

export function countStatuses(decisions: Record<string, DecisionRecord>, setId?: string): Record<Status, number> {
  const counts: Record<Status, number> = { want: 0, own: 0, pass: 0 };
  for (const decision of Object.values(decisions)) {
    if (setId && decision.setId !== setId) continue;
    counts[decision.status] += 1;
  }
  return counts;
}
