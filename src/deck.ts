import type { DecisionRecord } from "./types";

export function cardAfter(
  ids: readonly string[],
  decisions: Readonly<Record<string, DecisionRecord | undefined>>,
  fromId: string | null,
  skipSwiped: boolean,
): string | null {
  let start = 0;
  if (fromId != null) {
    const index = ids.indexOf(fromId);
    start = index === -1 ? 0 : index + 1;
  }
  for (let i = start; i < ids.length; i += 1) {
    if (!skipSwiped || !decisions[ids[i]]) return ids[i];
  }
  return null;
}

export function initialCard(
  ids: readonly string[],
  decisions: Readonly<Record<string, DecisionRecord | undefined>>,
  savedId: string | null,
  skipSwiped: boolean,
): string | null {
  if (savedId && ids.includes(savedId) && (!skipSwiped || !decisions[savedId])) return savedId;
  const from = savedId && ids.includes(savedId) ? savedId : null;
  return cardAfter(ids, decisions, from, skipSwiped);
}
