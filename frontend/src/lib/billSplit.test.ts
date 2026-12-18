import { describe, expect, it } from "vitest";
import { splitBill } from "./billSplit";

describe("bill splitting", () => {
  it("shares the tipped total exactly including leftover paise", () => {
    const result = splitBill(10000, 3, 10);
    expect(result.tipPaise).toBe(1000);
    expect(result.sharesPaise).toEqual([3667, 3667, 3666]);
    expect(result.sharesPaise.reduce((sum, value) => sum + value, 0)).toBe(result.totalPaise);
  });
});
