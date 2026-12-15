import type { DecisionRecord } from "./types";

export type SetProgress = {
  reviewed: number;
  total: number;
  reviewedPct: number;
  owned: number;
  wanted: number;
  ownedPct: number | null;
};

/** Nearest percent, but never 100 until the count is actually complete. */
export function percentComplete(part: number, whole: number): number {
  if (whole <= 0 || part <= 0) return 0;
  if (part >= whole) return 100;
  return Math.min(99, Math.round((part / whole) * 100));
}

export function setProgress(
  decisions: Record<string, DecisionRecord>,
  total: number,
  setId?: string,
): SetProgress {
  let want = 0;
  let own = 0;
  let pass = 0;
  for (const decision of Object.values(decisions)) {
    if (setId && decision.setId !== setId) continue;
    if (decision.status === "want") want += 1;
    else if (decision.status === "own") own += 1;
    else if (decision.status === "pass") pass += 1;
  }
  const reviewed = want + own + pass;
  const safeTotal = Math.max(0, total);
  const wanted = want + own;
  return {
    reviewed,
    total: safeTotal,
    reviewedPct: percentComplete(reviewed, safeTotal),
    owned: own,
    wanted,
    ownedPct: wanted === 0 ? null : percentComplete(own, wanted),
  };
}

export function combineProgress(parts: SetProgress[]): SetProgress {
  let reviewed = 0;
  let total = 0;
  let owned = 0;
  let wanted = 0;
  for (const part of parts) {
    reviewed += part.reviewed;
    total += part.total;
    owned += part.owned;
    wanted += part.wanted;
  }
  return {
    reviewed,
    total,
    reviewedPct: percentComplete(reviewed, total),
    owned,
    wanted,
    ownedPct: wanted === 0 ? null : percentComplete(owned, wanted),
  };
}

export function reviewedLabel(progress: SetProgress): string {
  return `Reviewed ${progress.reviewedPct}% · ${progress.reviewed}/${progress.total}`;
}

export function ownedLabel(progress: SetProgress): string {
  if (progress.wanted === 0) return "No wants yet";
  return `Owned ${progress.owned}/${progress.wanted} wanted · ${progress.ownedPct}%`;
}

export function isSetReviewed(progress: SetProgress): boolean {
  return progress.total > 0 && progress.reviewed >= progress.total;
}
