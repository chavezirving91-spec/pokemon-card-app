import { describe, expect, it } from "vitest";
import { gradedSearchLinks } from "./graded";

describe("gradedSearchLinks", () => {
  const links = gradedSearchLinks({ name: "Psyduck", number: "32", set: { name: "Boundaries Crossed" } });

  it("searches PriceCharting by name, set, and number", () => {
    const url = new URL(links.priceCharting);
    expect(url.hostname).toBe("www.pricecharting.com");
    expect(url.searchParams.get("type")).toBe("prices");
    expect(url.searchParams.get("q")).toBe("Psyduck Boundaries Crossed 32");
  });

  it("opens eBay sold and completed searches for PSA 10 and PSA 9", () => {
    for (const [href, grade] of [
      [links.ebayPsa10, "10"],
      [links.ebayPsa9, "9"],
    ] as const) {
      const url = new URL(href);
      expect(url.hostname).toBe("www.ebay.com");
      expect(url.searchParams.get("LH_Sold")).toBe("1");
      expect(url.searchParams.get("LH_Complete")).toBe("1");
      expect(url.searchParams.get("_nkw")).toBe(`Psyduck 32 Boundaries Crossed PSA ${grade}`);
    }
  });
});
