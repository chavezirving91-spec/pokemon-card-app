import { describe, expect, it } from "vitest";
import { combineProgress, isSetReviewed, ownedLabel, percentComplete, reviewedLabel, setProgress } from "./progress";
import type { DecisionRecord } from "./types";

function decide(setId: string, status: DecisionRecord["status"], count: number, prefix: string): Record<string, DecisionRecord> {
  const decisions: Record<string, DecisionRecord> = {};
  for (let index = 0; index < count; index += 1) {
    decisions[`${prefix}-${index}`] = { status, setId, at: index };
  }
  return decisions;
}

describe("percentComplete", () => {
  it("rounds, and stays under 100 until the count is finished", () => {
    expect(percentComplete(48, 115)).toBe(42);
    expect(percentComplete(3, 12)).toBe(25);
    expect(percentComplete(199, 200)).toBe(99);
    expect(percentComplete(115, 115)).toBe(100);
    expect(percentComplete(0, 115)).toBe(0);
    expect(percentComplete(1, 0)).toBe(0);
  });
});

describe("setProgress", () => {
  it("counts want, pass, and own as reviewed, and only want plus own as the ownership target", () => {
    const decisions = {
      ...decide("bw1", "want", 9, "w"),
      ...decide("bw1", "own", 3, "o"),
      ...decide("bw1", "pass", 36, "p"),
      ...decide("bw2", "own", 4, "other"),
    };
    const progress = setProgress(decisions, 115, "bw1");
    expect(progress.reviewed).toBe(48);
    expect(progress.reviewedPct).toBe(42);
    expect(progress.owned).toBe(3);
    expect(progress.wanted).toBe(12);
    expect(progress.ownedPct).toBe(25);
    expect(reviewedLabel(progress)).toBe("Reviewed 42% · 48/115");
    expect(ownedLabel(progress)).toBe("Owned 3/12 wanted · 25%");
    expect(isSetReviewed(progress)).toBe(false);
  });

  it("says there are no wants when nothing is wanted or owned", () => {
    const progress = setProgress(decide("bw1", "pass", 10, "p"), 115, "bw1");
    expect(progress.wanted).toBe(0);
    expect(progress.ownedPct).toBeNull();
    expect(ownedLabel(progress)).toBe("No wants yet");
    expect(reviewedLabel(progress)).toBe("Reviewed 9% · 10/115");
  });

  it("marks a set done only when every card has a decision", () => {
    const progress = setProgress(decide("bw2", "pass", 98, "p"), 98, "bw2");
    expect(progress.reviewedPct).toBe(100);
    expect(isSetReviewed(progress)).toBe(true);
    expect(ownedLabel(progress)).toBe("No wants yet");
  });

  it("adds per-set counts into an era total", () => {
    const first = setProgress(decide("xy1", "own", 2, "a"), 100, "xy1");
    const second = setProgress(
      { ...decide("xy2", "want", 2, "b"), ...decide("xy2", "pass", 8, "c") },
      100,
      "xy2",
    );
    const era = combineProgress([first, second]);
    expect(era.reviewed).toBe(12);
    expect(era.total).toBe(200);
    expect(era.reviewedPct).toBe(6);
    expect(era.owned).toBe(2);
    expect(era.wanted).toBe(4);
    expect(era.ownedPct).toBe(50);
    expect(reviewedLabel(era)).toBe("Reviewed 6% · 12/200");
    expect(ownedLabel(era)).toBe("Owned 2/4 wanted · 50%");
  });

  it("treats an owned card as wanted", () => {
    const progress = setProgress({ "bw1-1": { status: "own", setId: "bw1", at: 1 } }, 115, "bw1");
    expect(progress.wanted).toBe(1);
    expect(progress.owned).toBe(1);
    expect(progress.ownedPct).toBe(100);
    expect(ownedLabel(progress)).toBe("Owned 1/1 wanted · 100%");
  });
});
