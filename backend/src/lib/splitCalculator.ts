import { assertInteger } from "./money.js";

export interface AmountShare {
  userId: string;
  sharePaise: number;
}

export interface PercentageShare {
  userId: string;
  percent: number;
}

export interface ExpenseForBalance {
  paidById: string;
  amountPaise: number;
  shares: AmountShare[];
}

export interface SettlementForBalance {
  fromUserId: string;
  toUserId: string;
  amountPaise: number;
  status: "PENDING" | "PAID" | "CONFIRMED";
}

export interface DebtTransaction {
  fromUserId: string;
  toUserId: string;
  amountPaise: number;
}

function validatePaise(value: number, label: string): void {
  try {
    assertInteger(value);
  } catch {
    throw new Error(`${label} must be a safe integer number of paise`);
  }
  if (value < 0) throw new Error(`${label} cannot be negative`);
}

/** Split a total equally, assigning leftover paise by sorted user id. */
export function splitEqual(totalPaise: number, memberIds: string[]): AmountShare[] {
  validatePaise(totalPaise, "Total");
  if (memberIds.length === 0) throw new Error("At least one member is required");
  if (new Set(memberIds).size !== memberIds.length) throw new Error("Member ids must be unique");
  const sortedIds = [...memberIds].sort((a, b) => a.localeCompare(b));
  const total = BigInt(totalPaise);
  const count = BigInt(sortedIds.length);
  const base = total / count;
  const remainder = total % count;
  return sortedIds.map((userId, index) => ({
    userId,
    sharePaise: Number(base + (BigInt(index) < remainder ? 1n : 0n)),
  }));
}

/** Validate and return explicit paise shares whose sum equals the total. */
export function splitByAmount(totalPaise: number, shares: AmountShare[]): AmountShare[] {
  validatePaise(totalPaise, "Total");
  if (new Set(shares.map(({ userId }) => userId)).size !== shares.length) {
    throw new Error("Share user ids must be unique");
  }
  const sum = shares.reduce((total, share) => {
    validatePaise(share.sharePaise, "Share");
    return total + BigInt(share.sharePaise);
  }, 0n);
  if (sum !== BigInt(totalPaise)) throw new Error("Shares must sum exactly to totalPaise");
  return shares.map((share) => ({ ...share }));
}

/** Split by percentages with two decimal places, assigning rounding remainder to the largest share. */
export function splitByPercentage(totalPaise: number, shares: PercentageShare[]): AmountShare[] {
  validatePaise(totalPaise, "Total");
  if (shares.length === 0) throw new Error("At least one percentage share is required");
  if (new Set(shares.map(({ userId }) => userId)).size !== shares.length) {
    throw new Error("Share user ids must be unique");
  }
  const basisPoints = shares.map(({ percent }) => {
    if (!Number.isFinite(percent) || percent < 0) {
      throw new Error("Percentages must be non-negative with at most two decimal places");
    }
    const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(percent.toString());
    if (!match || match[1] === undefined) {
      throw new Error("Percentages must be non-negative with at most two decimal places");
    }
    const fraction = (match[2] ?? "").padEnd(2, "0");
    return BigInt(match[1]) * 100n + BigInt(fraction || "0");
  });
  const basisPointTotal = basisPoints.reduce((sum, value) => sum + value, 0n);
  if (basisPointTotal !== 10000n) throw new Error("Percentages must sum exactly to 100");

  const total = BigInt(totalPaise);
  const raw = basisPoints.map((points) => total * points);
  const amounts = raw.map((value) => value / 10000n);
  const allocated = amounts.reduce((sum, value) => sum + value, 0n);
  const leftover = total - allocated;
  const largestIndex = shares.reduce((largest, share, index) => {
    const largestShare = shares[largest];
    if (largestShare === undefined) return index;
    const current = basisPoints[index] ?? 0n;
    const prior = basisPoints[largest] ?? 0n;
    return current > prior || (current === prior && share.userId.localeCompare(largestShare.userId) < 0)
      ? index
      : largest;
  }, 0);
  if (amounts[largestIndex] === undefined) throw new Error("Unable to allocate percentage shares");
  amounts[largestIndex] = (amounts[largestIndex] ?? 0n) + leftover;
  return shares.map(({ userId }, index) => ({
    userId,
    sharePaise: Number(amounts[index] ?? 0n),
  }));
}

/** Calculate net paise balances, counting only paid or confirmed settlements. */
export function calculateBalances(
  expenses: ExpenseForBalance[],
  settlements: SettlementForBalance[],
): Record<string, number> {
  const balances = new Map<string, bigint>();
  const add = (userId: string, amount: bigint): void => {
    balances.set(userId, (balances.get(userId) ?? 0n) + amount);
  };
  for (const expense of expenses) {
    validatePaise(expense.amountPaise, "Expense amount");
    const shares = splitByAmount(expense.amountPaise, expense.shares);
    add(expense.paidById, BigInt(expense.amountPaise));
    for (const share of shares) add(share.userId, -BigInt(share.sharePaise));
  }
  for (const settlement of settlements) {
    validatePaise(settlement.amountPaise, "Settlement amount");
    if (settlement.status === "PENDING") continue;
    add(settlement.fromUserId, BigInt(settlement.amountPaise));
    add(settlement.toUserId, -BigInt(settlement.amountPaise));
  }
  return Object.fromEntries([...balances.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([userId, value]) => {
    const numeric = Number(value);
    assertInteger(numeric);
    return [userId, numeric];
  }));
}

/** Produce deterministic debt transfers that clear all supplied balances. */
export function simplifyDebts(balances: Record<string, number>): DebtTransaction[] {
  const entries = Object.entries(balances).sort(([a], [b]) => a.localeCompare(b));
  const values = entries.map(([userId, balance]) => {
    try {
      assertInteger(balance);
    } catch {
      throw new Error(`Balance for ${userId} must be a safe integer`);
    }
    return { userId, balance: BigInt(balance) };
  });
  const net = values.reduce((sum, entry) => sum + entry.balance, 0n);
  if (net !== 0n) throw new Error("Balances must sum to zero");
  const memo = new Map<string, DebtTransaction[]>();
  const search = (state: bigint[]): DebtTransaction[] => {
    let firstIndex = state.findIndex((balance) => balance !== 0n);
    if (firstIndex === -1) return [];
    while (firstIndex < state.length && state[firstIndex] === 0n) firstIndex += 1;
    const key = state.join(",");
    const cached = memo.get(key);
    if (cached !== undefined) return cached;

    const first = state[firstIndex];
    if (first === undefined) return [];
    let best: DebtTransaction[] | undefined;
    for (let otherIndex = firstIndex + 1; otherIndex < state.length; otherIndex += 1) {
      const other = state[otherIndex];
      if (other === undefined || other === 0n || (first > 0n) === (other > 0n)) continue;
      const next = [...state];
      const amount = first > 0n ? (first < -other ? first : -other) : (-first < other ? -first : other);
      next[firstIndex] = first > 0n ? first - amount : first + amount;
      next[otherIndex] = other > 0n ? other - amount : other + amount;
      const transaction: DebtTransaction = {
        fromUserId: first > 0n ? values[otherIndex]?.userId ?? "" : values[firstIndex]?.userId ?? "",
        toUserId: first > 0n ? values[firstIndex]?.userId ?? "" : values[otherIndex]?.userId ?? "",
        amountPaise: Number(amount),
      };
      const candidate = [transaction, ...search(next)];
      if (best === undefined || candidate.length < best.length) best = candidate;
      if (first + other === 0n) break;
    }
    const result = best ?? [];
    memo.set(key, result);
    return result;
  };
  return search(values.map(({ balance }) => balance));
}
