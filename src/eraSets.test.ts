import { describe, expect, it } from "vitest";
import { displayEras, mapApiSet, sortByRelease } from "./eraSets";
import type { SetDefinition } from "./types";

function set(id: string, releaseDate: string): SetDefinition {
  return {
    id,
    name: id,
    series: "",
    ptcgoCode: id,
    releaseDate,
    printedTotal: 1,
    total: 1,
    symbol: "",
    logo: "",
  };
}

describe("mapApiSet", () => {
  it("keeps the fields the set list needs, including specials and promos", () => {
    const mapped = mapApiSet({
      id: "g1",
      name: "Generations",
      series: "XY",
      ptcgoCode: "GEN",
      releaseDate: "2016/02/22",
      printedTotal: 83,
      total: 117,
      images: {
        symbol: "https://images.pokemontcg.io/g1/symbol.png",
        logo: "https://images.pokemontcg.io/g1/logo.png",
      },
    });
    expect(mapped).toMatchObject({
      id: "g1",
      name: "Generations",
      series: "XY",
      ptcgoCode: "GEN",
      releaseDate: "2016/02/22",
      printedTotal: 83,
      total: 117,
    });
  });

  it("drops a row without an id", () => {
    expect(mapApiSet({ name: "Mystery" })).toBeNull();
  });
});

describe("era order", () => {
  it("sorts a series by release date and lists newest era first", () => {
    const sorted = sortByRelease([
      set("xy1", "2014/02/05"),
      set("xyp", "2013/10/12"),
      set("sma", "2019/08/23"),
      set("sm115", "2019/08/23"),
    ]);
    expect(sorted.map((item) => item.id)).toEqual(["xyp", "xy1", "sm115", "sma"]);
    const eras = displayEras([set("bw1", "2011/04/25")], [set("xy1", "2014/02/05")], [set("sm1", "2017/02/03")]);
    expect(eras.map((era) => era.name)).toEqual(["Sun & Moon", "XY", "Black & White"]);
  });
});
