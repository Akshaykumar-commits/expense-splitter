import { describe, expect, it } from "vitest";
import type { PersonalExpense } from "../api/types";
import { buildCsv, buildUpiLink, buildWhatsAppMessage, filterBySearch, filterPersonalExpensesByDate, getDateRange, monthsInRange } from "./phase2";

describe("Phase 2 helper functions", () => {
  it("builds an encoded UPI payment link with two decimal rupees", () => {
    const link = buildUpiLink({ upiId: "payee name@bank", payeeName: "Asha & Co", amountPaise: 12345, note: "Dinner, 50%" });
    const params = new URL(link).searchParams;
    expect(new URL(link).protocol).toBe("upi:");
    expect(params.get("pa")).toBe("payee name@bank");
    expect(params.get("pn")).toBe("Asha & Co");
    expect(params.get("am")).toBe("123.45");
    expect(params.get("tn")).toBe("Dinner, 50%");
    expect(params.get("cu")).toBe("INR");
  });

  it("builds the requested WhatsApp reminder", () => {
    expect(buildWhatsAppMessage("Asha", "150.00", "Goa trip"))
      .toBe("Hi Asha, you owe ₹150.00 for Goa trip on Expense Splitter. Please pay when you can.");
  });

  it("escapes quotes, commas, and line breaks in CSV", () => {
    expect(buildCsv(["description", "amount"], [["Lunch, \"special\"\nmeal", "25.50"]]))
      .toBe('description,amount\r\n"Lunch, ""special""\nmeal",25.50');
  });

  it("calculates date presets and months touched by custom dates", () => {
    const now = new Date(2026, 5, 17, 12);
    expect(getDateRange("THIS_WEEK", now)).toEqual({ from: "2026-06-15", to: "2026-06-17" });
    expect(getDateRange("LAST_MONTH", now)).toEqual({ from: "2026-05-01", to: "2026-05-31" });
    expect(monthsInRange({ from: "2026-05-28", to: "2026-06-03" })).toEqual(["2026-05", "2026-06"]);
  });

  it("filters expenses by date and searches selected text", () => {
    const expenses = [
      { id: "1", spentOn: "2026-06-02T12:00:00.000Z", description: "Coffee" },
      { id: "2", spentOn: "2026-06-12T12:00:00.000Z", description: "Bus pass" },
    ] as PersonalExpense[];
    const inRange = filterPersonalExpensesByDate(expenses, { from: "2026-06-10", to: "2026-06-30" });
    expect(inRange.map((expense) => expense.id)).toEqual(["2"]);
    expect(filterBySearch(inRange, "BUS", (expense) => expense.description ?? "").map((expense) => expense.id)).toEqual(["2"]);
  });
});
