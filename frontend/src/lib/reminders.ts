import type { SavingsGoalSummary, SmartBudget, SurvivalState, UpcomingRecurringPayments } from "../api/types";
import { formatPaise } from "./money";

export interface ReminderInputs {
  upcoming: UpcomingRecurringPayments | null;
  survival: SurvivalState | null;
  smartBudget: SmartBudget | null;
  goals: SavingsGoalSummary[];
}

/** Build on-screen reminders from the app's already-loaded personal money data. */
export function buildReminderMessages(input: ReminderInputs): string[] {
  const messages: string[] = [];
  for (const bill of input.upcoming?.items ?? []) {
    if (bill.daysUntilDue < 0 || bill.daysUntilDue > 3) continue;
    const due = bill.daysUntilDue === 0 ? "is due today" : `is due in ${bill.daysUntilDue} ${bill.daysUntilDue === 1 ? "day" : "days"}`;
    messages.push(`${bill.name} ${due}: ${formatPaise(bill.amountPaise)}.`);
  }
  if (input.survival?.calculation?.status === "RUN_OUT") {
    messages.push("Survival warning: your money may run out before your next allowance.");
  }
  if (input.smartBudget?.status === "OVER" && input.smartBudget.remainingPaise !== null) {
    messages.push(`You are ${formatPaise(Math.abs(input.smartBudget.remainingPaise))} over this month's budget.`);
  }
  for (const goal of input.goals) {
    if (goal.daysLeft === null || goal.daysLeft < 0 || goal.daysLeft > 14) continue;
    const due = goal.daysLeft === 0 ? "is due today" : `is due in ${goal.daysLeft} ${goal.daysLeft === 1 ? "day" : "days"}`;
    messages.push(`${goal.name} goal ${due}.`);
  }
  return messages;
}
