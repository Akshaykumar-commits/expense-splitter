import type { SavingsGoalSummary, SmartBudget, SurvivalState, UpcomingRecurringPayments } from "../api/types";
import { buildReminderMessages } from "../lib/reminders";

interface RemindersCardProps {
  upcoming: UpcomingRecurringPayments | null;
  survival: SurvivalState | null;
  smartBudget: SmartBudget | null;
  goals: SavingsGoalSummary[];
  incomplete?: boolean;
}

export function RemindersCard({ upcoming, survival, smartBudget, goals, incomplete = false }: RemindersCardProps) {
  const messages = buildReminderMessages({ upcoming, survival, smartBudget, goals });
  return <section className="panel reminders-card" aria-labelledby="reminders-heading">
    <h2 id="reminders-heading">Reminders</h2>
    {messages.length > 0 ? <ul>{messages.map((message) => <li key={message}>{message}</li>)}</ul> : <p>No reminders right now.</p>}
    {incomplete ? <small>Some reminders could not be loaded.</small> : null}
  </section>;
}
