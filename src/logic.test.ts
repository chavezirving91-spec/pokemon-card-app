import { describe, expect, it } from "vitest";
import { enabledSets } from "./catalog";
import {
  compareCardNumber,
  formatCardNumber,
  headlinePrice,
  isHoloPlus,
  normalizeCard,
  sortCards,
  sumHeadlines,
} from "./cards";
import { cardAfter, initialCard } from "./deck";
import { parseBackup, sanitizeDecisions } from "./storage";
import type { Card, CardSet, DecisionRecord } from "./types";

const set: CardSet = {
  id: "bw1",
  name: "Black & White",
  series: "Black & White",
  printedTotal: 114,
  total: 115,
  releaseDate: "2011/04/25",
};

function card(partial: Partial<Card> & Pick<Card, "id" | "number">): Card {
  return {
    name: partial.name ?? "Snivy",
    supertype: "Pokémon",
    subtypes: ["Basic"],
    hp: "60",
    types: ["Grass"],
    evolvesFrom: null,
    rules: [],
    ancientTrait: null,
    abilities: [],
    attacks: [],
    weaknesses: [],
    resistances: [],
    retreatCost: ["Colorless"],
    set,
    artist: null,
    rarity: partial.rarity ?? "Common",
    images: { small: "", large: "" },
    tcgplayer: partial.tcgplayer ?? null,
    cardmarket: partial.cardmarket ?? null,
    ...partial,
  };
}

describe("catalog", () => {
  it("enables the verified Black & White sets, including promos and Dragon Vault", () => {
    expect(enabledSets().map((item) => item.id)).toEqual([
      "bw1",
      "bw2",
      "bw3",
      "bw4",
      "bw5",
      "bw6",
      "dv1",
      "bw7",
      "bw8",
      "bw9",
      "bw10",
      "bw11",
      "bwp",
    ]);
    expect(enabledSets().find((item) => item.id === "bw11")?.total).toBe(140);
  });
});

describe("numbers", () => {
  it("prints secrets over the printed total and leaves radiant numbers alone", () => {
    expect(formatCardNumber(card({ id: "bw1-115", number: "115" }))).toBe("115/114");
    expect(formatCardNumber(card({ id: "bw11-RC1", number: "RC1" }))).toBe("RC1");
    expect(formatCardNumber(card({ id: "bwp-BW01", number: "BW01" }))).toBe("BW01");
  });

  it("sorts the main set, then radiant collection, then promos", () => {
    const numbers = ["10", "2", "RC10", "RC2", "BW004", "BW01", "1"];
    expect([...numbers].sort(compareCardNumber)).toEqual(["1", "2", "10", "RC2", "RC10", "BW01", "BW004"]);
  });
});

describe("prices", () => {
  it("uses the normal market for a common and holofoil for a holo", () => {
    const common = card({
      id: "bw1-1",
      number: "1",
      rarity: "Common",
      tcgplayer: {
        url: null,
        updatedAt: "2026/10/15",
        prices: {
          normal: { low: 0.1, mid: 0.3, high: 1, market: 0.37 },
          reverseHolofoil: { low: 1, mid: 2, high: 9, market: 2.5 },
        },
      },
    });
    const secret = card({
      id: "bw1-115",
      number: "115",
      rarity: "Rare Secret",
      tcgplayer: {
        url: null,
        updatedAt: null,
        prices: { holofoil: { low: 20, mid: 40, high: 90, market: 55 } },
      },
    });
    expect(headlinePrice(common)).toMatchObject({ variant: "normal", kind: "market", amount: 0.37 });
    expect(headlinePrice(secret)).toMatchObject({ variant: "holofoil", amount: 55 });
    expect(isHoloPlus(common)).toBe(false);
    expect(isHoloPlus(secret)).toBe(true);
    expect(isHoloPlus(card({ id: "bw11-RC1", number: "RC1", rarity: "Common", tcgplayer: secret.tcgplayer }))).toBe(true);
  });

  it("sums market prices and counts cards with no price", () => {
    const priced = card({
      id: "a",
      number: "1",
      tcgplayer: { url: null, updatedAt: null, prices: { normal: { low: 1, mid: 1, high: 1, market: 2 } } },
    });
    const missing = card({ id: "b", number: "2", tcgplayer: null });
    expect(sumHeadlines([priced, missing])).toEqual({ total: 2, priced: 1, unpriced: 1, usedFallback: 0 });
  });

  it("falls back to mid when market is missing", () => {
    const cardOnlyMid = card({
      id: "c",
      number: "3",
      tcgplayer: { url: null, updatedAt: null, prices: { normal: { low: 1, mid: 4, high: 8, market: null } } },
    });
    expect(headlinePrice(cardOnlyMid)?.kind).toBe("mid");
  });
});

describe("deck", () => {
  const ids = ["a", "b", "c", "d"];
  const decided: Record<string, DecisionRecord> = {
    a: { status: "pass", setId: "bw1", at: 1 },
    b: { status: "want", setId: "bw1", at: 2 },
  };

  it("skips cards that already have a decision", () => {
    expect(initialCard(ids, decided, null, true)).toBe("c");
    expect(cardAfter(ids, decided, "c", true)).toBe("d");
    expect(cardAfter(ids, { ...decided, c: { status: "own", setId: "bw1", at: 3 } }, "c", true)).toBe("d");
    expect(cardAfter(ids, decided, "d", true)).toBeNull();
  });

  it("walks every card when skip is off", () => {
    expect(initialCard(ids, decided, null, false)).toBe("a");
    expect(cardAfter(ids, decided, "a", false)).toBe("b");
    expect(initialCard(ids, decided, "b", false)).toBe("b");
  });
});

describe("backup", () => {
  it("accepts a binder file and drops bad rows", () => {
    const parsed = parseBackup({
      app: "binder",
      version: 1,
      decisions: {
        "bw1-1": { status: "want", setId: "bw1", at: 5 },
        bad: { status: "love", setId: "bw1" },
      },
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.decisions["bw1-1"].status).toBe("want");
      expect(parsed.skipped).toBe(1);
    }
  });

  it("rejects a different app", () => {
    expect(parseBackup({ app: "other", decisions: {} }).ok).toBe(false);
    expect(sanitizeDecisions(null)).toEqual({});
  });
});

describe("normalize", () => {
  it("maps an API card into the trimmed shape", () => {
    const [normalized] = sortCards([
      normalizeCard(
        {
          id: "bw1-6",
          name: "Serperior",
          supertype: "Pokémon",
          subtypes: ["Stage 2"],
          hp: "130",
          types: ["Grass"],
          evolvesFrom: "Servine",
          abilities: [{ name: "Royal Heal", text: "Heal 10.", type: "Ability" }],
          attacks: [{ name: "Leaf Tornado", cost: ["Grass", "Colorless"], damage: "60", text: "The Defending Pokémon is now Confused." }],
          weaknesses: [{ type: "Fire", value: "×2" }],
          retreatCost: ["Colorless"],
          set: { id: "bw1", name: "Black & White", series: "Black & White", printedTotal: 114, total: 115, releaseDate: "2011/04/25" },
          number: "6",
          artist: "Kagemaru Himeno",
          rarity: "Rare Holo",
          images: { small: "https://images.pokemontcg.io/bw1/6.png", large: "https://images.pokemontcg.io/bw1/6_hires.png" },
          tcgplayer: { url: "https://prices.pokemontcg.io/tcgplayer/bw1-6", updatedAt: "2026/10/15", prices: { holofoil: { low: 1, mid: 2, high: 5, market: 2.4 } } },
          cardmarket: {
            updatedAt: "2026/07/01",
            prices: { trendPrice: 1.2, averageSellPrice: 1, avg30: 0.9, lowPrice: 0.4, reverseHoloTrend: 0, reverseHoloAvg30: 1.5 },
          },
        },
        set,
      )!,
    ]);
    expect(normalized.name).toBe("Serperior");
    expect(normalized.abilities[0].name).toBe("Royal Heal");
    expect(normalized.attacks[0].cost).toEqual(["Grass", "Colorless"]);
    expect(normalized.cardmarket?.trend).toBe(1.2);
    expect(normalized.cardmarket?.avg30).toBe(0.9);
    expect(normalized.cardmarket?.reverseTrend).toBeNull();
    expect(normalized.cardmarket?.reverseAvg30).toBe(1.5);
    expect(headlinePrice(normalized)?.amount).toBe(2.4);
  });
});
