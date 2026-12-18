import { describe, expect, it } from "vitest";
import { calculateSurvival, daysUntilAllowance, sumUpcomingBillsPaise } from "./survival.js";

const base = {
  allowancePaise: 1_000_000,
  spentPaise: 400_000,
  upcomingBillsPaise: 100_000,
  upcomingBillCount: 1,
  planUpdatedAt: new Date(2026, 3, 1),
  nextAllowanceDate: new Date(2026, 3, 16),
  today: new Date(2026, 3, 1),
};

describe("survival calculations", () => {
  it("uses floor division after subtracting bills first", () => {
    expect(calculateSurvival({ ...base, today: new Date(2026, 3, 1) })).toMatchObject({
      currentBalancePaise: 600_000,
      upcomingBillsPaise: 100_000,
      safeToSpendPaise: 500_000,
      daysUntilAllowance: 15,
      safePerDayPaise: 33_333,
      status: "SAFE",
    });
  });
  it("returns zero days and a null daily amount when allowance is today", () => {
    expect(daysUntilAllowance(new Date(2026, 3, 16), new Date(2026, 3, 16))).toBe(0);
    expect(calculateSurvival({ ...base, nextAllowanceDate: new Date(2026, 3, 1) })).toMatchObject({ daysUntilAllowance: 0, safePerDayPaise: null });
  });
  it("marks a negative safe amount as run out", () => {
    expect(calculateSurvival({ ...base, upcomingBillsPaise: 700_000 }).status).toBe("RUN_OUT");
  });
  it("uses the daily allowance thresholds", () => {
    expect(calculateSurvival({ ...base, spentPaise: 700_000, upcomingBillsPaise: 0 }).safePerDayPaise).toBe(20_000);
    expect(calculateSurvival({ ...base, spentPaise: 700_000, upcomingBillsPaise: 0 }).status).toBe("SAFE");
    expect(calculateSurvival({ ...base, spentPaise: 700_015, upcomingBillsPaise: 0 }).status).toBe("TIGHT");
    expect(calculateSurvival({ ...base, spentPaise: 900_000, upcomingBillsPaise: 100_000, upcomingBillCount: 1 }).status).toBe("RUN_OUT");
  });
  it("sums active monthly bills due before, but not on, the allowance date", () => {
    const result = sumUpcomingBillsPaise([
      { id: "rent", name: "Rent", amountPaise: 1000, category: "HOME", dayOfMonth: 5, active: true },
      { id: "phone", name: "Phone", amountPaise: 200, category: "BILLS", dayOfMonth: 16, active: true },
      { id: "paused", name: "Paused", amountPaise: 500, category: "BILLS", dayOfMonth: 3, active: false },
    ], new Date(2026, 3, 1), new Date(2026, 3, 16));
    expect(result).toEqual({ totalPaise: 1000, count: 1 });
  });
});
