import type { RecurringPaymentForGeneration } from "./recurring.js";
import { getRecurringDueDate } from "./recurring.js";

export type SurvivalStatus = "SAFE" | "TIGHT" | "RUN_OUT";

export interface SurvivalCalculationInput {
  allowancePaise: number;
  spentPaise: number;
  upcomingBillsPaise: number;
  upcomingBillCount: number;
  planUpdatedAt: Date;
  nextAllowanceDate: Date;
  today: Date;
}

export interface SurvivalCalculation {
  currentBalancePaise: number;
  daysUntilAllowance: number;
  upcomingBillsPaise: number;
  safeToSpendPaise: number;
  safePerDayPaise: number | null;
  status: SurvivalStatus;
  runOutDate: Date | null;
}

/** Return calendar-day distance from today to the next allowance date. */
export function daysUntilAllowance(today: Date, allowanceDate: Date): number {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end = new Date(allowanceDate.getFullYear(), allowanceDate.getMonth(), allowanceDate.getDate());
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 86_400_000));
}

/** Sum active recurring bills scheduled from today up to, but excluding, allowance day. */
export function sumUpcomingBillsPaise(
  payments: RecurringPaymentForGeneration[], today: Date, allowanceDate: Date,
): { totalPaise: number; count: number } {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end = new Date(allowanceDate.getFullYear(), allowanceDate.getMonth(), allowanceDate.getDate());
  let total = 0n;
  let count = 0;
  for (const payment of payments) {
    if (!payment.active) continue;
    const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
    while (cursor < end) {
      const month = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
      const utcDueDate = getRecurringDueDate(month, payment.dayOfMonth);
      const dueDate = new Date(utcDueDate.getUTCFullYear(), utcDueDate.getUTCMonth(), utcDueDate.getUTCDate());
      if (dueDate >= start && dueDate < end) {
        total += BigInt(payment.amountPaise);
        count += 1;
      }
      cursor.setMonth(cursor.getMonth() + 1);
    }
  }
  const totalPaise = Number(total);
  if (!Number.isSafeInteger(totalPaise)) throw new Error("Upcoming bills exceed the safe integer range");
  return { totalPaise, count };
}

/** Calculate the remaining balance, daily spend limit, status, and estimated run-out date. */
export function calculateSurvival(input: SurvivalCalculationInput): SurvivalCalculation {
  for (const [label, value] of [
    ["Allowance", input.allowancePaise], ["Spending", input.spentPaise], ["Upcoming bills", input.upcomingBillsPaise],
  ] as const) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error(`${label} must be non-negative integer paise`);
  }
  if (!Number.isSafeInteger(input.upcomingBillCount) || input.upcomingBillCount < 0) throw new Error("Bill count must be a non-negative integer");

  const currentBalancePaise = input.allowancePaise - input.spentPaise;
  const safeToSpendPaise = currentBalancePaise - input.upcomingBillsPaise;
  if (!Number.isSafeInteger(currentBalancePaise) || !Number.isSafeInteger(safeToSpendPaise)) throw new Error("Survival balance exceeds the safe integer range");
  const days = daysUntilAllowance(input.today, input.nextAllowanceDate);
  const safePerDayPaise = days === 0 ? null : Math.floor(safeToSpendPaise / days);
  const status: SurvivalStatus = safeToSpendPaise < 0 || (safePerDayPaise === 0 && input.upcomingBillCount > 0)
    ? "RUN_OUT"
    : safePerDayPaise !== null && safePerDayPaise >= 20_000 ? "SAFE" : "TIGHT";

  const today = new Date(input.today.getFullYear(), input.today.getMonth(), input.today.getDate());
  const planStart = new Date(input.planUpdatedAt.getFullYear(), input.planUpdatedAt.getMonth(), input.planUpdatedAt.getDate());
  const elapsedDays = Math.max(1, Math.round((today.getTime() - planStart.getTime()) / 86_400_000) + 1);
  const dailyPacePaise = Math.floor(input.spentPaise / elapsedDays);
  let runOutDate: Date | null = null;
  if (safeToSpendPaise <= 0) runOutDate = today;
  else if (dailyPacePaise > 0 && days > 0) {
    const daysToRunOut = Math.ceil(safeToSpendPaise / dailyPacePaise);
    if (daysToRunOut < days) {
      runOutDate = new Date(today);
      runOutDate.setDate(runOutDate.getDate() + daysToRunOut);
    }
  }

  return {
    currentBalancePaise,
    daysUntilAllowance: days,
    upcomingBillsPaise: input.upcomingBillsPaise,
    safeToSpendPaise,
    safePerDayPaise,
    status,
    runOutDate,
  };
}
