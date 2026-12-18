import { describe, expect, it } from "vitest";
import { buildInsights, type InsightExpense } from "./insights";

function expense(amountPaise: number, category: InsightExpense["category"], description: string | null = null): InsightExpense {
  return { amountPaise, category, description };
}

describe("monthly insights", () => {
  it("names the biggest category", () => {
    expect(buildInsights([expense(500, "FOOD"), expense(200, "SHOPPING")], [])).toContain("Food is your biggest spend, ₹5.00 this month.");
  });

  it("compares the largest category increase with last month", () => {
    expect(buildInsights([expense(800, "SHOPPING"), expense(100, "FOOD")], [expense(300, "SHOPPING"), expense(200, "FOOD")]))
      .toContain("You spent ₹5.00 more on Shopping than last month.");
  });

  it("finds an expense more than three times the monthly average", () => {
    expect(buildInsights([
      expense(10_000, "FOOD"), expense(10_000, "FOOD"), expense(10_000, "FOOD"), expense(100_000, "SHOPPING", "New shoes"),
    ], [])).toContain("A large spend: ₹1,000.00 for New shoes.");
  });

  it("returns no messages when there is no current-month spending", () => {
    expect(buildInsights([], [expense(500, "FOOD")])).toEqual([]);
  });

  it("does not compare when last month has no spending", () => {
    expect(buildInsights([expense(500, "FOOD")], [])).toEqual(["Food is your biggest spend, ₹5.00 this month."]);
  });
});
