import { describe, expect, it } from "vitest";
import type { Card, PricePoint } from "./types";
import { VALUE_THRESHOLDS, peakPhrase, valueSignal, valueTier } from "./value";

function point(market: number | null, mid: number | null = null): PricePoint {
  return { low: null, mid, high: null, market };
}

function priced(rarity: string | null, prices: Record<string, PricePoint>): Card {
  return {
    id: "bw7-32",
    name: "Psyduck",
    supertype: "Pokémon",
    subtypes: ["Basic"],
    hp: "60",
    types: ["Water"],
    evolvesFrom: null,
    rules: [],
    ancientTrait: null,
    abilities: [],
    attacks: [],
    weaknesses: [],
    resistances: [],
    retreatCost: [],
    set: {
      id: "bw7",
      name: "Boundaries Crossed",
      series: "Black & White",
      printedTotal: 149,
      total: 153,
      releaseDate: "2012/11/07",
    },
    number: "32",
    artist: null,
    rarity,
    images: { small: "", large: "" },
    tcgplayer: { url: null, updatedAt: null, prices },
    cardmarket: null,
  };
}

describe("value tiers", () => {
  it("stays quiet under $5 and steps up at 5, 20, and 50", () => {
    expect(valueTier(4.99)).toBeNull();
    expect(valueTier(VALUE_THRESHOLDS.dollar)).toBe("dollar");
    expect(valueTier(19.99)).toBe("dollar");
    expect(valueTier(VALUE_THRESHOLDS.double)).toBe("double");
    expect(valueTier(49.99)).toBe("double");
    expect(valueTier(VALUE_THRESHOLDS.chase)).toBe("chase");
  });

  it("uses the highest market across variants, including reverse holo", () => {
    const signal = valueSignal(
      priced("Common", {
        normal: point(0.4, 0.3),
        reverseHolofoil: point(12, 9),
        holofoil: point(6, 5),
      }),
    );
    expect(signal).toMatchObject({
      variant: "reverseHolofoil",
      variantLabel: "Reverse holo",
      kind: "market",
      amount: 12,
      tier: "dollar",
      sleeper: true,
    });
    expect(peakPhrase(signal!)).toBe("Reverse holo raw $12.00");
  });

  it("falls back to the highest mid when no variant has a market", () => {
    const signal = valueSignal(
      priced("Uncommon", {
        normal: point(null, 2),
        holofoil: point(null, 8.5),
      }),
    );
    expect(signal).toMatchObject({ variant: "holofoil", kind: "mid", amount: 8.5, tier: "dollar", sleeper: true });
    expect(peakPhrase(signal!)).toBe("Holofoil raw mid $8.50");
  });

  it("ignores the high listing, even when it is far above market", () => {
    const signal = valueSignal(
      priced("Common", {
        normal: { low: 0.5, mid: 1, high: 800, market: 4 },
        reverseHolofoil: { low: 1, mid: 2, high: 900, market: null },
      }),
    );
    expect(signal).toMatchObject({ variant: "normal", kind: "market", amount: 4, tier: null, sleeper: true });
  });

  it("shows no badge when prices are missing", () => {
    expect(valueSignal(priced("Common", {}))).toBeNull();
    expect(valueSignal(priced("Common", { normal: point(null, null) }))).toBeNull();
    const bare = priced("Common", {});
    bare.tcgplayer = null;
    expect(valueSignal(bare)).toBeNull();
  });
});

describe("sleeper tag", () => {
  it("tags a common or uncommon at $3 or more, even under the $ badge", () => {
    const sleeper = valueSignal(priced("Common", { reverseHolofoil: point(3) }));
    expect(sleeper).toMatchObject({ tier: null, sleeper: true, amount: 3 });
    const uncommon = valueSignal(priced("Uncommon", { normal: point(4.99) }));
    expect(uncommon).toMatchObject({ tier: null, sleeper: true });
  });

  it("skips cheap commons and pricey rares", () => {
    expect(valueSignal(priced("Common", { normal: point(2.99) }))).toMatchObject({ tier: null, sleeper: false });
    expect(valueSignal(priced("Rare", { holofoil: point(4) }))).toMatchObject({ tier: null, sleeper: false });
    expect(valueSignal(priced("Rare Holo", { holofoil: point(91.18) }))).toMatchObject({
      tier: "chase",
      sleeper: false,
    });
    expect(valueSignal(priced("Common", { reverseHolofoil: point(91.18, 119.99), normal: point(16.23) }))).toMatchObject({
      variant: "reverseHolofoil",
      amount: 91.18,
      tier: "chase",
      sleeper: true,
    });
  });
});
