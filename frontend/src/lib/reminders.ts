import type { SavingsGoalSummary, SmartBudget, SurvivalState, UpcomingRecurringPayments } from "../api/types";
import { formatPaise } from "./money";

export interface ReminderInputs {
  upcoming: UpcomingRecurringPayments | null;
  survival: SurvivalState | null;
  smartBudget: SmartBudget | null;
  goals: SavingsGoalSummary[];
}

export interface ReminderItem {
  id: string;
  message: string;
  action: string;
  to: string;
  focus?: "budget" | "survival";
}

/** Build reminders with a destination for the relevant action. */
export function buildReminderItems(input: ReminderInputs): ReminderItem[] {
  const messages: ReminderItem[] = [];
  for (const bill of input.upcoming?.items ?? []) {
    if (bill.daysUntilDue < 0 || bill.daysUntilDue > 3) continue;
    const due = bill.daysUntilDue === 0 ? "is due today" : `is due in ${bill.daysUntilDue} ${bill.daysUntilDue === 1 ? "day" : "days"}`;
    messages.push({ id: `bill-${bill.id}`, message: `${bill.name} ${due}: ${formatPaise(bill.amountPaise)}.`, action: "View repeat bills", to: "/money/recurring" });
  }
  if (input.survival?.calculation?.status === "RUN_OUT") {
    messages.push({ id: "survival", message: "Your money may run out before your next allowance.", action: "Review survival plan", to: "/money", focus: "survival" });
  }
  if (input.smartBudget?.status === "OVER" && input.smartBudget.remainingPaise !== null) {
    messages.push({ id: "budget", message: `You are ${formatPaise(Math.abs(input.smartBudget.remainingPaise))} over this month's budget.`, action: "Review budget", to: "/money", focus: "budget" });
  }
  for (const goal of input.goals) {
    if (goal.daysLeft === null || goal.daysLeft < 0 || goal.daysLeft > 14) continue;
    const due = goal.daysLeft === 0 ? "is due today" : `is due in ${goal.daysLeft} ${goal.daysLeft === 1 ? "day" : "days"}`;
    messages.push({ id: `goal-${goal.id}`, message: `${goal.name} goal ${due}.`, action: "View savings goals", to: "/goals" });
  }
  return messages;
}

export function buildReminderMessages(input: ReminderInputs): string[] {
  return buildReminderItems(input).map((item) => item.message);
}
