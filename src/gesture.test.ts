import { describe, expect, it } from "vitest";
import { TAP_MAX_MS, TAP_SLOP_PX, isCardTap } from "./gesture";

describe("isCardTap", () => {
  it("accepts a short press that barely moves", () => {
    expect(isCardTap(0, 0, 40)).toBe(true);
    expect(isCardTap(6, -4, 180)).toBe(true);
    expect(isCardTap(0, 0, TAP_MAX_MS)).toBe(true);
    expect(isCardTap(TAP_SLOP_PX - 0.1, 0, 120)).toBe(true);
  });

  it("rejects a drag, a held press, and a flick", () => {
    expect(isCardTap(TAP_SLOP_PX, 0, 80)).toBe(false);
    expect(isCardTap(8, 8, 100)).toBe(false);
    expect(isCardTap(0, 70, 200)).toBe(false);
    expect(isCardTap(120, 4, 160)).toBe(false);
    expect(isCardTap(2, 1, TAP_MAX_MS + 1)).toBe(false);
    expect(isCardTap(0, 0, -1)).toBe(false);
  });
});
