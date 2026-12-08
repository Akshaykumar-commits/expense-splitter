import { describe, expect, it } from "vitest";
import { assertInteger, paiseToRupeesString, rupeesToPaise } from "./money.js";

describe("money helpers", () => {
  it("converts rupees to paise with half-up rounding", () => {
    expect(rupeesToPaise("1.23")).toBe(123);
    expect(rupeesToPaise(1.2)).toBe(120);
    expect(rupeesToPaise("1.2")).toBe(120);
    expect(rupeesToPaise("1.239")).toBe(124);
    expect(rupeesToPaise("-1.235")).toBe(-124);
  });

  it("handles negative values", () => {
    expect(rupeesToPaise("-12.34")).toBe(-1234);
    expect(paiseToRupeesString(-123456)).toBe("-₹1,234.56");
  });

  it("formats Indian grouped rupees", () => {
    expect(paiseToRupeesString(123450)).toBe("₹1,234.50");
  });

  it("rejects invalid inputs and non-integers", () => {
    expect(() => rupeesToPaise("abc")).toThrow();
    expect(() => rupeesToPaise(Number.NaN)).toThrow();
    expect(() => assertInteger(1.5)).toThrow();
  });
});
