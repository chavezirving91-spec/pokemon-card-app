import type { EraDefinition, SetDefinition } from "./types";

/**
 * Black & White set IDs were read from
 * https://api.pokemontcg.io/v2/sets?q=series:"Black & White"
 * on 2026-12-14. Totals include secret rares. Legendary Treasures (bw11)
 * total 140 includes the Radiant Collection (RC1 onward).
 *
 * To add a later era, query the same endpoint for that series, paste the
 * verified sets into the matching block, and set `enabled: true`.
 * Swiping, prices, and lists all read from `enabledSets()`.
 */
function set(
  id: string,
  name: string,
  ptcgoCode: string,
  releaseDate: string,
  printedTotal: number,
  total: number,
): SetDefinition {
  return {
    id,
    name,
    series: "Black & White",
    ptcgoCode,
    releaseDate,
    printedTotal,
    total,
    symbol: `https://images.pokemontcg.io/${id}/symbol.png`,
    logo: `https://images.pokemontcg.io/${id}/logo.png`,
  };
}

const BLACK_AND_WHITE: SetDefinition[] = [
  set("bw1", "Black & White", "BLW", "2011/04/25", 114, 115),
  set("bw2", "Emerging Powers", "EPO", "2011/08/31", 98, 98),
  set("bw3", "Noble Victories", "NVI", "2011/11/16", 101, 102),
  set("bw4", "Next Destinies", "NXD", "2012/02/08", 99, 103),
  set("bw5", "Dark Explorers", "DEX", "2012/05/09", 108, 111),
  set("bw6", "Dragons Exalted", "DRX", "2012/08/15", 124, 128),
  set("dv1", "Dragon Vault", "DRV", "2012/10/05", 20, 21),
  set("bw7", "Boundaries Crossed", "BCR", "2012/11/07", 149, 153),
  set("bw8", "Plasma Storm", "PLS", "2013/02/06", 135, 138),
  set("bw9", "Plasma Freeze", "PLF", "2013/05/08", 116, 122),
  set("bw10", "Plasma Blast", "PLB", "2013/08/14", 101, 105),
  set("bw11", "Legendary Treasures", "LTR", "2013/11/06", 113, 140),
  set("bwp", "BW Black Star Promos", "PR-BLW", "2011/03/01", 101, 101),
];

export const ERAS: EraDefinition[] = [
  { id: "bw", name: "Black & White", enabled: true, sets: BLACK_AND_WHITE },
  { id: "xy", name: "XY", enabled: false, sets: [] },
  { id: "sm", name: "Sun & Moon", enabled: false, sets: [] },
  { id: "swsh", name: "Sword & Shield", enabled: false, sets: [] },
  { id: "sv", name: "Scarlet & Violet", enabled: false, sets: [] },
  { id: "me", name: "Mega Evolution", enabled: false, sets: [] },
];

export function enabledEras(): EraDefinition[] {
  return ERAS.filter((era) => era.enabled);
}

export function enabledSets(): SetDefinition[] {
  return enabledEras().flatMap((era) => era.sets);
}

export function getSet(id: string): SetDefinition | undefined {
  return enabledSets().find((setDef) => setDef.id === id);
}

export function laterEraNames(): string[] {
  return ERAS.filter((era) => !era.enabled).map((era) => era.name);
}
