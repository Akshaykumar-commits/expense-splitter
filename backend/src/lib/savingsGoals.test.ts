import { describe, expect, it } from "vitest";
import { getSavingsDaysLeft, getSavingsProgressPercent, getSavingsRemainingPaise } from "./savingsGoals.js";

describe("savings goal calculations", () => {
  it("calculates progress percentage", () => {
    expect(getSavingsProgressPercent(500_000, 2_000_000)).toBe(25);
  });

  it("caps progress at 100 percent", () => {
    expect(getSavingsProgressPercent(2_500_000, 2_000_000)).toBe(100);
    expect(getSavingsRemainingPaise(2_500_000, 2_000_000)).toBe(0);
  });

  it("floors partial percentage values", () => {
    expect(getSavingsProgressPercent(1, 3)).toBe(33);
  });

  it("counts calendar days left until the target", () => {
    expect(getSavingsDaysLeft(new Date(2026, 5, 15), new Date(2026, 5, 10))).toBe(5);
    expect(getSavingsDaysLeft(new Date(2026, 5, 10), new Date(2026, 5, 10))).toBe(0);
    expect(getSavingsDaysLeft(new Date(2026, 5, 9), new Date(2026, 5, 10))).toBe(0);
  });
});
