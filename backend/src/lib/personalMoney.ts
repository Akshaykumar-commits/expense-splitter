export const PERSONAL_EXPENSE_CATEGORIES = [
  "FOOD",
  "TRANSPORT",
  "BILLS",
  "HEALTH",
  "EDUCATION",
  "SHOPPING",
  "HOME",
  "OTHER",
  "SUBSCRIPTION",
] as const;

export type PersonalExpenseCategory = typeof PERSONAL_EXPENSE_CATEGORIES[number];

export interface PersonalExpenseAmount {
  amountPaise: number;
  category: PersonalExpenseCategory;
}

export interface PersonalBudgetLimit {
  limitPaise: number;
}

export interface PersonalMoneySummary {
  totalSpentPaise: number;
  count: number;
  byCategory: Record<PersonalExpenseCategory, number>;
  budget: { limitPaise: number; remainingPaise: number } | null;
}

/** Parse a YYYY-MM month into inclusive start and exclusive end dates. */
export function parseMonthRange(month: string): { start: Date; end: Date } {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match || match[1] === undefined || match[2] === undefined) {
    throw new Error("Month must use YYYY-MM format");
  }
  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  if (monthNumber < 1 || monthNumber > 12) throw new Error("Month must be between 01 and 12");
  const start = new Date(0);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCFullYear(year, monthNumber - 1, 1);
  const end = new Date(0);
  end.setUTCHours(0, 0, 0, 0);
  end.setUTCFullYear(monthNumber === 12 ? year + 1 : year, monthNumber === 12 ? 0 : monthNumber, 1);
  return {
    start,
    end,
  };
}

/** Sum expenses by category and calculate the remaining monthly budget. */
export function summarizePersonalMoney(
  expenses: PersonalExpenseAmount[],
  budget: PersonalBudgetLimit | null,
): PersonalMoneySummary {
  const totals = Object.fromEntries(PERSONAL_EXPENSE_CATEGORIES.map((category) => [category, 0n])) as Record<PersonalExpenseCategory, bigint>;
  let total = 0n;
  for (const expense of expenses) {
    if (!Number.isSafeInteger(expense.amountPaise) || expense.amountPaise <= 0) {
      throw new Error("Expense amounts must be positive integer paise");
    }
    const amount = BigInt(expense.amountPaise);
    total += amount;
    totals[expense.category] += amount;
  }

  const toSafeNumber = (value: bigint): number => {
    const numeric = Number(value);
    if (!Number.isSafeInteger(numeric)) throw new Error("Personal money total exceeds the safe integer range");
    return numeric;
  };
  const totalSpentPaise = toSafeNumber(total);
  const byCategory = Object.fromEntries(PERSONAL_EXPENSE_CATEGORIES.map((category) => [category, toSafeNumber(totals[category])])) as Record<PersonalExpenseCategory, number>;
  if (budget && (!Number.isSafeInteger(budget.limitPaise) || budget.limitPaise <= 0)) {
    throw new Error("Budget must be positive integer paise");
  }

  return {
    totalSpentPaise,
    count: expenses.length,
    byCategory,
    budget: budget
      ? { limitPaise: budget.limitPaise, remainingPaise: toSafeNumber(BigInt(budget.limitPaise) - total) }
      : null,
  };
}
