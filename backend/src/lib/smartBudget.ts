export type SmartBudgetStatus = "SAFE" | "TIGHT" | "OVER" | "NO_BUDGET";
export type PaceStatus = "ON_TRACK" | "OVER_TODAY";

export interface SmartBudgetInput {
  month: string;
  limitPaise: number | null;
  spentPaise: number;
  todaySpentPaise: number;
}

export interface SmartBudgetResult extends SmartBudgetInput {
  remainingPaise: number | null;
  daysLeft: number;
  dailyAllowancePaise: number | null;
  status: SmartBudgetStatus;
  paceStatus: PaceStatus;
}

/** Validate and parse a calendar month in YYYY-MM form. */
export function parseSmartBudgetMonth(month: string): { year: number; monthIndex: number; daysInMonth: number } {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
  if (!match || match[1] === undefined || match[2] === undefined) throw new Error("Month must use a valid YYYY-MM value");
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  return { year, monthIndex, daysInMonth: new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate() };
}

/** Count inclusive remaining days for a selected month relative to the supplied date. */
export function getSmartBudgetDaysLeft(month: string, today: Date): number {
  const parsed = parseSmartBudgetMonth(month);
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const selected = new Date(parsed.year, parsed.monthIndex, 1);
  const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  if (selected < currentMonth) return 0;
  if (selected > currentMonth) return parsed.daysInMonth;
  return parsed.daysInMonth - now.getDate() + 1;
}

/** Build personalized budget pace values from integer paise and a calendar date. */
export function calculateSmartBudget(input: SmartBudgetInput, today: Date): SmartBudgetResult {
  parseSmartBudgetMonth(input.month);
  for (const [label, amount] of [["Spent", input.spentPaise], ["Today's spending", input.todaySpentPaise]] as const) {
    if (!Number.isSafeInteger(amount) || amount < 0) throw new Error(`${label} must be non-negative integer paise`);
  }
  if (input.limitPaise !== null && (!Number.isSafeInteger(input.limitPaise) || input.limitPaise <= 0)) {
    throw new Error("Budget must be positive integer paise or null");
  }
  const daysLeft = getSmartBudgetDaysLeft(input.month, today);
  if (input.limitPaise === null) {
    return { ...input, remainingPaise: null, daysLeft, dailyAllowancePaise: null, status: "NO_BUDGET", paceStatus: "ON_TRACK" };
  }
  const remainingBigInt = BigInt(input.limitPaise) - BigInt(input.spentPaise);
  const remainingPaise = Number(remainingBigInt);
  if (!Number.isSafeInteger(remainingPaise)) throw new Error("Remaining budget exceeds the safe integer range");
  let dailyAllowancePaise: number | null = null;
  if (daysLeft > 0) {
    const divisor = BigInt(daysLeft);
    let dailyBigInt = remainingBigInt / divisor;
    if (remainingBigInt < 0n && remainingBigInt % divisor !== 0n) dailyBigInt -= 1n;
    dailyAllowancePaise = Number(dailyBigInt);
    if (!Number.isSafeInteger(dailyAllowancePaise)) throw new Error("Daily allowance exceeds the safe integer range");
  }
  const status: SmartBudgetStatus = remainingBigInt < 0n
    ? "OVER"
    : BigInt(input.spentPaise) * 100n < BigInt(input.limitPaise) * 80n ? "SAFE" : "TIGHT";
  const paceStatus: PaceStatus = dailyAllowancePaise === null || input.todaySpentPaise <= dailyAllowancePaise ? "ON_TRACK" : "OVER_TODAY";
  return { ...input, remainingPaise, daysLeft, dailyAllowancePaise, status, paceStatus };
}
