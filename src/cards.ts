import type { Card, CardSet, Headline, PricePoint, RarityMode } from "./types";

const VARIANT_LABELS: Record<string, string> = {
  normal: "Normal",
  holofoil: "Holofoil",
  reverseHolofoil: "Reverse holo",
  "1stEditionHolofoil": "1st edition holo",
  "1stEditionNormal": "1st edition",
  unlimitedHolofoil: "Unlimited holo",
  unlimited: "Unlimited",
};

const RARITY_ORDER = [
  "Common",
  "Uncommon",
  "Rare",
  "Rare Holo",
  "Rare Holo EX",
  "Rare Ultra",
  "Rare Secret",
  "Rare Rainbow",
  "Rare ACE",
  "Illustration Rare",
  "Special Illustration Rare",
  "Hyper Rare",
  "Promo",
  "Unspecified",
];

const HOLO_RARITY = /holo|ultra|secret|rainbow|illustration|hyper|shiny|radiant|amazing|ace spec|gold/i;

export function variantLabel(key: string): string {
  return VARIANT_LABELS[key] ?? key.replace(/([A-Z])/g, " $1").replace(/^./, (char) => char.toUpperCase());
}

export function rarityKey(card: Card): string {
  return card.rarity ?? "Unspecified";
}

export function rarityRank(rarity: string): number {
  const index = RARITY_ORDER.indexOf(rarity);
  return index === -1 ? RARITY_ORDER.length : index;
}

/** Holos, secret rares, and cards that are only priced as holofoil (Radiant Collection, Dragon Vault). */
export function isHoloPlus(card: Card): boolean {
  if (card.rarity && HOLO_RARITY.test(card.rarity)) return true;
  const keys = Object.keys(card.tcgplayer?.prices ?? {});
  return keys.includes("holofoil") && !keys.includes("normal");
}

export function cardMatchesFilter(card: Card, mode: RarityMode, picked: readonly string[]): boolean {
  if (mode === "holo") return isHoloPlus(card);
  if (mode === "pick") return picked.includes(rarityKey(card));
  return true;
}

export function numberRank(number: string): { group: number; n: number } {
  if (/^\d+$/.test(number)) return { group: 0, n: Number.parseInt(number, 10) };
  const radiant = /^RC(\d+)$/i.exec(number);
  if (radiant) return { group: 1, n: Number.parseInt(radiant[1], 10) };
  const tail = /(\d+)$/.exec(number);
  if (tail) return { group: 2, n: Number.parseInt(tail[1], 10) };
  return { group: 3, n: 0 };
}

export function compareCardNumber(a: string, b: string): number {
  const left = numberRank(a);
  const right = numberRank(b);
  if (left.group !== right.group) return left.group - right.group;
  if (left.n !== right.n) return left.n - right.n;
  return a.localeCompare(b);
}

export function sortCards(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => compareCardNumber(a.number, b.number) || a.id.localeCompare(b.id));
}

/** Collector number over the printed total, e.g. 115/114. Promo and RC numbers stay as printed. */
export function formatCardNumber(card: Pick<Card, "number" | "set">): string {
  if (/^\d+$/.test(card.number)) return `${Number.parseInt(card.number, 10)}/${card.set.printedTotal}`;
  return card.number;
}

export function isRadiant(card: Pick<Card, "number">): boolean {
  return /^RC\d+$/i.test(card.number);
}

export function preferredVariant(card: Card): string | null {
  const prices = card.tcgplayer?.prices ?? {};
  const keys = Object.keys(prices);
  if (keys.length === 0) return null;
  const holoRarity = card.rarity ? HOLO_RARITY.test(card.rarity) || /promo/i.test(card.rarity) : false;
  const holoOnly = Boolean(prices.holofoil) && !prices.normal;
  if ((holoRarity || holoOnly) && prices.holofoil) return "holofoil";
  if (prices.normal) return "normal";
  if (prices.holofoil) return "holofoil";
  return keys.find((key) => key !== "reverseHolofoil") ?? keys[0];
}

function positiveKind(row: PricePoint): Headline["kind"] | null {
  if (row.market != null && row.market > 0) return "market";
  if (row.mid != null && row.mid > 0) return "mid";
  if (row.low != null && row.low > 0) return "low";
  return null;
}

export function headlinePrice(card: Card): Headline | null {
  const variant = preferredVariant(card);
  if (!variant) return null;
  const row = card.tcgplayer?.prices[variant];
  if (!row) return null;
  const kind = positiveKind(row);
  if (!kind) return null;
  return {
    variant,
    variantLabel: variantLabel(variant),
    kind,
    amount: row[kind] as number,
  };
}

export function orderedVariants(card: Card): string[] {
  const keys = Object.keys(card.tcgplayer?.prices ?? {});
  const preferred = preferredVariant(card);
  const rank = (key: string) => {
    if (key === preferred) return 0;
    if (key === "normal") return 1;
    if (key === "holofoil") return 2;
    if (key === "reverseHolofoil") return 3;
    return 4;
  };
  return keys.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

export function sumHeadlines(cards: Card[]): {
  total: number;
  priced: number;
  unpriced: number;
  usedFallback: number;
} {
  let total = 0;
  let priced = 0;
  let unpriced = 0;
  let usedFallback = 0;
  for (const card of cards) {
    const headline = headlinePrice(card);
    if (!headline) {
      unpriced += 1;
      continue;
    }
    total += headline.amount;
    priced += 1;
    if (headline.kind !== "market") usedFallback += 1;
  }
  return { total, priced, unpriced, usedFallback };
}

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function positive(value: unknown): number | null {
  const parsed = num(value);
  return parsed != null && parsed > 0 ? parsed : null;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
}

export function normalizeCard(raw: unknown, fallbackSet: CardSet): Card | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id = asText(row.id);
  const name = asText(row.name);
  const number = asText(row.number);
  if (!id || !name || !number) return null;

  const setRaw = row.set && typeof row.set === "object" ? (row.set as Record<string, unknown>) : {};
  const images = row.images && typeof row.images === "object" ? (row.images as Record<string, unknown>) : {};
  const small = asText(images.small);
  const large = asText(images.large) || small;

  const tcgRaw = row.tcgplayer && typeof row.tcgplayer === "object" ? (row.tcgplayer as Record<string, unknown>) : null;
  const priceRaw =
    tcgRaw?.prices && typeof tcgRaw.prices === "object" ? (tcgRaw.prices as Record<string, unknown>) : null;
  const prices: Record<string, PricePoint> = {};
  if (priceRaw) {
    for (const [key, value] of Object.entries(priceRaw)) {
      if (!value || typeof value !== "object") continue;
      const point = value as Record<string, unknown>;
      prices[key] = {
        low: num(point.low),
        mid: num(point.mid),
        high: num(point.high),
        market: num(point.market),
      };
    }
  }

  const cmRaw = row.cardmarket && typeof row.cardmarket === "object" ? (row.cardmarket as Record<string, unknown>) : null;
  const cmPrices = cmRaw?.prices && typeof cmRaw.prices === "object" ? (cmRaw.prices as Record<string, unknown>) : null;

  const ancient =
    row.ancientTrait && typeof row.ancientTrait === "object"
      ? (row.ancientTrait as Record<string, unknown>)
      : null;

  return {
    id,
    name,
    supertype: asText(row.supertype) || "Card",
    subtypes: asList(row.subtypes),
    hp: asText(row.hp) || null,
    types: asList(row.types),
    evolvesFrom: asText(row.evolvesFrom) || null,
    rules: asList(row.rules),
    ancientTrait: ancient && asText(ancient.name) ? { name: asText(ancient.name), text: asText(ancient.text) } : null,
    abilities: Array.isArray(row.abilities)
      ? row.abilities
          .map((ability) => {
            const item = ability as Record<string, unknown>;
            return { name: asText(item.name), text: asText(item.text), type: asText(item.type) || "Ability" };
          })
          .filter((ability) => ability.name)
      : [],
    attacks: Array.isArray(row.attacks)
      ? row.attacks
          .map((attack) => {
            const item = attack as Record<string, unknown>;
            return {
              name: asText(item.name),
              text: asText(item.text),
              damage: asText(item.damage),
              cost: asList(item.cost),
            };
          })
          .filter((attack) => attack.name)
      : [],
    weaknesses: asTypeValues(row.weaknesses),
    resistances: asTypeValues(row.resistances),
    retreatCost: asList(row.retreatCost),
    set: {
      id: asText(setRaw.id) || fallbackSet.id,
      name: asText(setRaw.name) || fallbackSet.name,
      series: asText(setRaw.series) || fallbackSet.series,
      printedTotal: num(setRaw.printedTotal) ?? fallbackSet.printedTotal,
      total: num(setRaw.total) ?? fallbackSet.total,
      releaseDate: asText(setRaw.releaseDate) || fallbackSet.releaseDate,
    },
    number,
    artist: asText(row.artist) || null,
    rarity: asText(row.rarity) || null,
    images: { small: small || large, large: large || small },
    tcgplayer:
      tcgRaw && Object.keys(prices).length > 0
        ? { url: asText(tcgRaw.url) || null, updatedAt: asText(tcgRaw.updatedAt) || null, prices }
        : null,
    cardmarket: cmPrices
      ? {
          url: asText(cmRaw?.url) || null,
          updatedAt: asText(cmRaw?.updatedAt) || null,
          trend: positive(cmPrices.trendPrice),
          average: positive(cmPrices.averageSellPrice),
          avg30: positive(cmPrices.avg30),
          low: positive(cmPrices.lowPrice),
          reverseTrend: positive(cmPrices.reverseHoloTrend),
          reverseAvg30: positive(cmPrices.reverseHoloAvg30),
        }
      : null,
  };
}

function asTypeValues(value: unknown): { type: string; value: string }[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      const row = item as Record<string, unknown>;
      return { type: asText(row.type), value: asText(row.value) };
    })
    .filter((item) => item.type);
}

export function isPokemon(card: Card): boolean {
  return card.supertype === "Pokémon" || card.supertype === "Pokemon";
}
