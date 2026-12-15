export type Status = "want" | "own" | "pass";

export type PricePoint = {
  low: number | null;
  mid: number | null;
  high: number | null;
  market: number | null;
};

export type CardSet = {
  id: string;
  name: string;
  series: string;
  printedTotal: number;
  total: number;
  releaseDate: string;
};

export type Attack = {
  name: string;
  text: string;
  damage: string;
  cost: string[];
};

export type Ability = {
  name: string;
  text: string;
  type: string;
};

export type TypeValue = {
  type: string;
  value: string;
};

export type Card = {
  id: string;
  name: string;
  supertype: string;
  subtypes: string[];
  hp: string | null;
  types: string[];
  evolvesFrom: string | null;
  rules: string[];
  ancientTrait: { name: string; text: string } | null;
  abilities: Ability[];
  attacks: Attack[];
  weaknesses: TypeValue[];
  resistances: TypeValue[];
  retreatCost: string[];
  set: CardSet;
  number: string;
  artist: string | null;
  rarity: string | null;
  images: { small: string; large: string };
  tcgplayer: {
    url: string | null;
    updatedAt: string | null;
    prices: Record<string, PricePoint>;
  } | null;
  cardmarket: {
    url: string | null;
    updatedAt: string | null;
    trend: number | null;
    average: number | null;
    avg30: number | null;
    low: number | null;
    reverseTrend: number | null;
    reverseAvg30: number | null;
  } | null;
};

export type DecisionRecord = {
  status: Status;
  setId: string;
  at: number;
};

export type HistoryEntry = {
  cardId: string;
  prev: DecisionRecord | null;
};

export type RarityMode = "all" | "holo" | "pick";

export type Settings = {
  skipSwiped: boolean;
  rarityMode: RarityMode;
  pickedRarities: string[];
  seenSwipeHint: boolean;
};

export type Persisted = {
  version: 1;
  decisions: Record<string, DecisionRecord>;
  history: HistoryEntry[];
  settings: Settings;
};

export type BackupFile = {
  app: "binder";
  version: 1;
  exportedAt: string;
  decisions: Record<string, DecisionRecord>;
};

export type Headline = {
  variant: string;
  variantLabel: string;
  kind: "market" | "mid" | "low";
  amount: number;
};

export type SetDefinition = {
  id: string;
  name: string;
  series: string;
  ptcgoCode: string;
  releaseDate: string;
  printedTotal: number;
  total: number;
  symbol: string;
  logo: string;
};

export type EraDefinition = {
  id: string;
  name: string;
  /** Flip to true after pasting set IDs verified from pokemontcg.io. */
  enabled: boolean;
  sets: SetDefinition[];
};
