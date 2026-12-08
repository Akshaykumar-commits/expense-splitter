import { describe, expect, it } from "vitest";
import {
  calculateBalances,
  simplifyDebts,
  splitByAmount,
  splitByPercentage,
  splitEqual,
} from "./splitCalculator.js";

describe("split calculator", () => {
  it("splits equally and assigns leftover paise by sorted id", () => {
    expect(splitEqual(100, ["c", "a", "b"])).toEqual([
      { userId: "a", sharePaise: 34 },
      { userId: "b", sharePaise: 33 },
      { userId: "c", sharePaise: 33 },
    ]);
  });

  it("rejects custom amounts that do not match the total", () => {
    expect(() => splitByAmount(100, [
      { userId: "a", sharePaise: 40 },
      { userId: "b", sharePaise: 50 },
    ])).toThrow(/sum exactly/);
  });

  it("allocates percentage rounding remainder and preserves total", () => {
    const shares = splitByPercentage(101, [
      { userId: "a", percent: 33.33 },
      { userId: "b", percent: 33.33 },
      { userId: "c", percent: 33.34 },
    ]);
    expect(shares.reduce((sum, share) => sum + share.sharePaise, 0)).toBe(101);
  });

  it("rejects percentages that do not sum to 100", () => {
    expect(() => splitByPercentage(100, [
      { userId: "a", percent: 50 },
      { userId: "b", percent: 49.99 },
    ])).toThrow(/sum exactly to 100/);
  });

  it("calculates balances after expenses and a partial settlement", () => {
    const balances = calculateBalances([
      { paidById: "a", amountPaise: 300, shares: [{ userId: "a", sharePaise: 100 }, { userId: "b", sharePaise: 200 }] },
      { paidById: "b", amountPaise: 200, shares: [{ userId: "a", sharePaise: 100 }, { userId: "b", sharePaise: 100 }] },
    ], [
      { fromUserId: "a", toUserId: "b", amountPaise: 50, status: "PAID" },
      { fromUserId: "b", toUserId: "a", amountPaise: 90, status: "PENDING" },
    ]);
    expect(balances).toEqual({ a: 150, b: -150 });
  });

  it("simplifies a four-person balance and clears each balance", () => {
    const balances = { a: 100, b: -50, c: -30, d: -20 };
    const transactions = simplifyDebts(balances);
    expect(transactions.length).toBeLessThanOrEqual(3);
    expect(transactions.every(({ amountPaise }) => amountPaise > 0)).toBe(true);
    const cleared: Record<string, number> = { ...balances };
    for (const transaction of transactions) {
      cleared[transaction.fromUserId] = (cleared[transaction.fromUserId] ?? 0) + transaction.amountPaise;
      cleared[transaction.toUserId] = (cleared[transaction.toUserId] ?? 0) - transaction.amountPaise;
    }
    expect(cleared).toEqual({ a: 0, b: 0, c: 0, d: 0 });
  });

  it("returns no transactions for all-zero balances", () => {
    expect(simplifyDebts({ a: 0, b: 0 })).toEqual([]);
  });

  it("preserves large paise amounts", () => {
    const shares = splitEqual(999999999, ["b", "a"]);
    expect(shares.reduce((sum, share) => sum + share.sharePaise, 0)).toBe(999999999);
    expect(splitByPercentage(999999999, [
      { userId: "a", percent: 50 },
      { userId: "b", percent: 50 },
    ]).reduce((sum, share) => sum + share.sharePaise, 0)).toBe(999999999);
  });
});
