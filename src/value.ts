import { variantLabel } from "./cards";
import { money } from "./format";
import type { Card } from "./types";

/** Change these to retune badges. Amounts are US dollars. */
export const VALUE_THRESHOLDS = {
  /** Common or Uncommon at or above this gets a Sleeper tag. */
  sleeper: 3,
  /** At or above this, show a $ badge. Below it, no dollar badge. */
  dollar: 5,
  /** At or above this, show $$. */
  double: 20,
  /** At or above this, show $$$ Chase. */
  chase: 50,
} as const;

export type ValueTier = "dollar" | "double" | "chase";

export type ValueSignal = {
  variant: string;
  variantLabel: string;
  kind: "market" | "mid";
  amount: number;
  tier: ValueTier | null;
  sleeper: boolean;
};

type Candidate = { variant: string; kind: "market" | "mid"; amount: number };

function bestAmount(prices: Card["tcgplayer"], kind: "market" | "mid"): Candidate | null {
  if (!prices) return null;
  let best: Candidate | null = null;
  for (const [variant, point] of Object.entries(prices.prices)) {
    const amount = point[kind];
    if (amount == null || !(amount > 0)) continue;
    if (!best || amount > best.amount) best = { variant, kind, amount };
  }
  return best;
}

/** Highest TCGplayer market across variants. If none of them have a market, the highest mid. */
export function peakPrice(card: Card): Candidate | null {
  return bestAmount(card.tcgplayer, "market") ?? bestAmount(card.tcgplayer, "mid");
}

export function valueTier(amount: number): ValueTier | null {
  if (amount >= VALUE_THRESHOLDS.chase) return "chase";
  if (amount >= VALUE_THRESHOLDS.double) return "double";
  if (amount >= VALUE_THRESHOLDS.dollar) return "dollar";
  return null;
}

export function isSleeperRarity(rarity: string | null): boolean {
  return rarity != null && /^(common|uncommon)$/i.test(rarity.trim());
}

export function valueSignal(card: Card): ValueSignal | null {
  const peak = peakPrice(card);
  if (!peak) return null;
  return {
    ...peak,
    variantLabel: variantLabel(peak.variant),
    tier: valueTier(peak.amount),
    sleeper: isSleeperRarity(card.rarity) && peak.amount >= VALUE_THRESHOLDS.sleeper,
  };
}

/** Which printing set the badge, e.g. "Reverse holo raw $12.00". */
export function peakPhrase(signal: ValueSignal): string {
  const price = money(signal.amount);
  return signal.kind === "mid" ? `${signal.variantLabel} raw mid ${price}` : `${signal.variantLabel} raw ${price}`;
}
