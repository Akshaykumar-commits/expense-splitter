import { describe, expect, it } from "vitest";
import { formatPaise, rupeesToPaise } from "./money";

describe("frontend money helpers", () => {
  it("parses rupees into paise and rounds using decimal digits", () => {
    expect(rupeesToPaise("1234.50")).toBe(123450);
    expect(rupeesToPaise("1.239")).toBe(124);
    expect(rupeesToPaise("-1.235")).toBe(-124);
  });

  it("formats paise as INR with Indian grouping", () => {
    expect(formatPaise(123450)).toBe("₹1,234.50");
    expect(formatPaise(-15000)).toBe("-₹150.00");
  });

  it("rejects invalid and unsafe values", () => {
    expect(() => rupeesToPaise("not money")).toThrow();
    expect(() => rupeesToPaise("999999999999999999999.99")).toThrow(/too large/);
    expect(() => formatPaise(1.5)).toThrow(/integer paise/);
  });
});
