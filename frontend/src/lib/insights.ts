import type { PersonalExpenseCategory } from "../api/types";
import { formatPaise } from "./money";

export interface InsightExpense {
  amountPaise: number;
  category: PersonalExpenseCategory;
  description: string | null;
}

const CATEGORY_NAMES: Record<PersonalExpenseCategory, string> = {
  FOOD: "Food",
  TRANSPORT: "Transport",
  BILLS: "Bills",
  HEALTH: "Health",
  EDUCATION: "Learning",
  SHOPPING: "Shopping",
  HOME: "Home",
  OTHER: "Other",
  SUBSCRIPTION: "Subscriptions",
};

function totalsByCategory(expenses: InsightExpense[]): Map<PersonalExpenseCategory, bigint> {
  const totals = new Map<PersonalExpenseCategory, bigint>();
  for (const expense of expenses) {
    if (!Number.isSafeInteger(expense.amountPaise) || expense.amountPaise < 0) throw new Error("Expense amounts must be non-negative integer paise");
    totals.set(expense.category, (totals.get(expense.category) ?? 0n) + BigInt(expense.amountPaise));
  }
  return totals;
}

function asSafePaise(value: bigint): number {
  const amount = Number(value);
  if (!Number.isSafeInteger(amount)) throw new Error("Insight amount exceeds the safe integer range");
  return amount;
}

/** Build up to three plain-language insights from this month and last month's expenses. */
export function buildInsights(currentExpenses: InsightExpense[], previousExpenses: InsightExpense[]): string[] {
  if (currentExpenses.length === 0) return [];
  const insights: string[] = [];
  const currentTotals = totalsByCategory(currentExpenses);
  const biggest = [...currentTotals.entries()].sort((left, right) =>
    left[1] === right[1] ? left[0].localeCompare(right[0]) : left[1] > right[1] ? -1 : 1,
  )[0];
  if (biggest) insights.push(`${CATEGORY_NAMES[biggest[0]]} is your biggest spend, ${formatPaise(asSafePaise(biggest[1]))} this month.`);

  if (previousExpenses.length > 0) {
    const previousTotals = totalsByCategory(previousExpenses);
    const increases = [...currentTotals.entries()]
      .map(([category, amount]) => ({ category, difference: amount - (previousTotals.get(category) ?? 0n) }))
      .filter((entry) => entry.difference > 0n)
      .sort((left, right) => left.difference === right.difference
        ? left.category.localeCompare(right.category)
        : left.difference > right.difference ? -1 : 1);
    const largestIncrease = increases[0];
    if (largestIncrease) insights.push(`You spent ${formatPaise(asSafePaise(largestIncrease.difference))} more on ${CATEGORY_NAMES[largestIncrease.category]} than last month.`);
  }

  const totalPaise = currentExpenses.reduce((sum, expense) => sum + BigInt(expense.amountPaise), 0n);
  const count = BigInt(currentExpenses.length);
  const unusualExpenses = currentExpenses.filter((expense) => BigInt(expense.amountPaise) * count > totalPaise * 3n)
    .sort((left, right) => right.amountPaise - left.amountPaise);
  const unusual = unusualExpenses[0];
  if (unusual) {
    const label = unusual.description?.trim() || CATEGORY_NAMES[unusual.category].toLowerCase();
    insights.push(`A large spend: ${formatPaise(unusual.amountPaise)} for ${label}.`);
  }
  return insights.slice(0, 3);
}
