import { describe, expect, it } from "vitest";
import { calculateEmi } from "./emi";

describe("EMI calculator", () => {
  it("calculates EMI for a monthly interest rate", () => {
    expect(calculateEmi(10000000, 10, 12).monthlyEmiPaise).toBe(879159);
  });
  it("handles zero interest", () => {
    expect(calculateEmi(100000, 0, 10)).toEqual({ monthlyEmiPaise: 10000, totalInterestPaise: 0, totalPayablePaise: 100000 });
  });
});
