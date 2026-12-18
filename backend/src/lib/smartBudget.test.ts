import { describe, expect, it } from "vitest";
import { calculateSmartBudget, getSmartBudgetDaysLeft } from "./smartBudget.js";

describe("smart budget calculations", () => {
  it("uses floor division for a daily limit", () => {
    expect(calculateSmartBudget({ month: "2026-04", limitPaise: 1_000_000, spentPaise: 400_000, todaySpentPaise: 0 }, new Date(2026, 3, 16)).dailyAllowancePaise).toBe(40_000);
    expect(calculateSmartBudget({ month: "2026-04", limitPaise: 1_000_001, spentPaise: 400_000, todaySpentPaise: 0 }, new Date(2026, 3, 16)).dailyAllowancePaise).toBe(40_000);
  });
  it("allows remaining funds to be negative and marks over budget", () => {
    expect(calculateSmartBudget({ month: "2026-04", limitPaise: 1000, spentPaise: 1500, todaySpentPaise: 0 }, new Date(2026, 3, 16))).toMatchObject({ remainingPaise: -500, status: "OVER" });
  });
  it("counts the month end inclusively and gives a future month all of its days", () => {
    expect(getSmartBudgetDaysLeft("2026-04", new Date(2026, 3, 30))).toBe(1);
    expect(getSmartBudgetDaysLeft("2026-05", new Date(2026, 3, 30))).toBe(31);
  });
  it("returns zero days for a past month and no daily allowance", () => {
    expect(calculateSmartBudget({ month: "2026-03", limitPaise: 1000, spentPaise: 0, todaySpentPaise: 0 }, new Date(2026, 3, 1))).toMatchObject({ daysLeft: 0, dailyAllowancePaise: null });
  });
  it("returns no budget values when none is set", () => {
    expect(calculateSmartBudget({ month: "2026-04", limitPaise: null, spentPaise: 200, todaySpentPaise: 20 }, new Date(2026, 3, 16))).toMatchObject({ limitPaise: null, remainingPaise: null, dailyAllowancePaise: null, status: "NO_BUDGET" });
  });
  it("switches to tight at exactly 80 percent spent", () => {
    expect(calculateSmartBudget({ month: "2026-04", limitPaise: 10000, spentPaise: 7999, todaySpentPaise: 0 }, new Date(2026, 3, 16)).status).toBe("SAFE");
    expect(calculateSmartBudget({ month: "2026-04", limitPaise: 10000, spentPaise: 8000, todaySpentPaise: 0 }, new Date(2026, 3, 16)).status).toBe("TIGHT");
  });
});
