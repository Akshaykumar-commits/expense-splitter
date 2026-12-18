import type { PersonalExpenseCategory } from "@prisma/client";
import { prisma } from "./prisma.js";

export interface RecurringPaymentForGeneration {
  id: string;
  name: string;
  amountPaise: number;
  category: PersonalExpenseCategory;
  dayOfMonth: number;
  active: boolean;
}

/** Resolve a payment's due date, clamping invalid high days to the month's last day. */
export function getRecurringDueDate(month: string, dayOfMonth: number): Date {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
  if (!match || !match[1] || !match[2]) throw new Error("Month must use YYYY-MM format");
  if (!Number.isSafeInteger(dayOfMonth) || dayOfMonth < 1) throw new Error("Due day must be a positive integer");
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, monthIndex, Math.min(dayOfMonth, lastDay)));
}

/** Decide whether a recurring payment should be generated for the current month. */
export function shouldGenerateRecurringPayment(
  payment: RecurringPaymentForGeneration,
  month: string,
  today: Date,
  loggedMonths: ReadonlySet<string>,
): boolean {
  if (!payment.active || loggedMonths.has(`${payment.id}:${month}`)) return false;
  const dueDate = getRecurringDueDate(month, payment.dayOfMonth);
  const todayMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  return todayMonth === month && dueDate.getUTCDate() <= today.getDate();
}

/** Generate due personal expenses and their idempotency logs in one transaction. */
export async function generateDueRecurringExpenses(userId: string, month: string, today = new Date()): Promise<void> {
  const currentMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  if (month !== currentMonth) return;

  await prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "RecurringPayment"
      WHERE "userId" = ${userId}::uuid AND "active" = true
      ORDER BY "id" FOR UPDATE
    `;
    const payments = await transaction.recurringPayment.findMany({ where: { userId, active: true } });
    for (const payment of payments) {
      const dueDate = getRecurringDueDate(month, payment.dayOfMonth);
      if (dueDate.getUTCDate() > today.getDate()) continue;
      const existingLog = await transaction.recurringPaymentLog.findUnique({
        where: { recurringPaymentId_month: { recurringPaymentId: payment.id, month } },
        select: { id: true },
      });
      if (existingLog) continue;
      const expense = await transaction.personalExpense.create({
        data: {
          userId,
          amountPaise: payment.amountPaise,
          category: payment.category,
          description: payment.name,
          spentOn: dueDate,
        },
        select: { id: true },
      });
      await transaction.recurringPaymentLog.create({
        data: { recurringPaymentId: payment.id, month, expenseId: expense.id },
      });
    }
  });
}

export interface UpcomingRecurringPayment extends RecurringPaymentForGeneration {
  daysUntilDue: number;
}

/** Return active payments due between today and the end of the requested window. */
export function getUpcomingRecurringPayments<T extends RecurringPaymentForGeneration>(
  payments: T[], days: number, today: Date,
): Array<T & { daysUntilDue: number }> {
  if (!Number.isSafeInteger(days) || days < 1 || days > 90) throw new Error("Days must be between 1 and 90");
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end = new Date(start);
  end.setDate(end.getDate() + days);
  return payments.filter((payment) => payment.active).flatMap((payment) => {
    const candidates = [0, 1, 2].map((offset) => {
      const date = new Date(start.getFullYear(), start.getMonth() + offset, 1);
      const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const due = getRecurringDueDate(month, payment.dayOfMonth);
      return new Date(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
    });
    const dueDate = candidates.find((candidate) => candidate >= start && candidate <= end);
    if (!dueDate) return [];
    const daysUntilDue = Math.round((dueDate.getTime() - start.getTime()) / 86_400_000);
    return [{ ...payment, daysUntilDue }];
  }).sort((a, b) => a.daysUntilDue - b.daysUntilDue || a.id.localeCompare(b.id));
}
