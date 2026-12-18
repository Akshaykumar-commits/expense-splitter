import { describe, expect, it } from "vitest";
import { getRecurringDueDate, getUpcomingRecurringPayments, shouldGenerateRecurringPayment } from "./recurring.js";

const payment = { id: "rent", name: "Rent", amountPaise: 800000, category: "HOME" as const, dayOfMonth: 1, active: true };

describe("recurring payment helpers", () => {
  it("calculates the scheduled due date", () => {
    expect(getRecurringDueDate("2026-06", 5).toISOString()).toBe("2026-06-05T00:00:00.000Z");
  });
  it("skips a month that already has a log", () => {
    expect(shouldGenerateRecurringPayment(payment, "2026-06", new Date(2026, 5, 7), new Set(["rent:2026-06"]))).toBe(false);
  });
  it("skips paused payments", () => {
    expect(shouldGenerateRecurringPayment({ ...payment, active: false }, "2026-06", new Date(2026, 5, 7), new Set())).toBe(false);
  });
  it("handles day one through twenty eight and clamps high days safely", () => {
    expect(getRecurringDueDate("2026-02", 1).getUTCDate()).toBe(1);
    expect(getRecurringDueDate("2026-02", 28).getUTCDate()).toBe(28);
    expect(getRecurringDueDate("2026-02", 31).getUTCDate()).toBe(28);
  });
  it("returns only active due items in the upcoming window", () => {
    const results = getUpcomingRecurringPayments([payment, { ...payment, id: "paused", active: false }], 7, new Date(2026, 5, 1));
    expect(results.map(({ id, daysUntilDue }) => ({ id, daysUntilDue }))).toEqual([{ id: "rent", daysUntilDue: 0 }]);
  });
});
