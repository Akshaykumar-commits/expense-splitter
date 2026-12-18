import { describe, expect, it } from "vitest";
import { parseMonthRange, summarizePersonalMoney, type PersonalExpenseCategory } from "./personalMoney.js";

describe("personal money helpers", () => {
  it("parses a valid calendar month", () => {
    const range = parseMonthRange("2026-12");
    expect(range.start.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(range.end.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });

  it("rejects invalid month values", () => {
    expect(() => parseMonthRange("2026-13")).toThrow(/between 01 and 12/);
    expect(() => parseMonthRange("2026-1")).toThrow(/YYYY-MM/);
  });

  it("calculates total, category totals, and remaining budget in integer paise", () => {
    const expenses: Array<{ amountPaise: number; category: PersonalExpenseCategory }> = [
      { amountPaise: 1250, category: "FOOD" },
      { amountPaise: 800, category: "FOOD" },
      { amountPaise: 500, category: "TRANSPORT" },
    ];
    expect(summarizePersonalMoney(expenses, { limitPaise: 5000 })).toEqual({
      totalSpentPaise: 2550,
      count: 3,
      byCategory: { FOOD: 2050, TRANSPORT: 500, BILLS: 0, HEALTH: 0, EDUCATION: 0, SHOPPING: 0, HOME: 0, OTHER: 0, SUBSCRIPTION: 0 },
      budget: { limitPaise: 5000, remainingPaise: 2450 },
    });
  });

  it("returns null without a budget and supports overspending", () => {
    expect(summarizePersonalMoney([], null).budget).toBeNull();
    expect(summarizePersonalMoney([{ amountPaise: 200, category: "HOME" }], { limitPaise: 100 }).budget?.remainingPaise).toBe(-100);
  });
});
