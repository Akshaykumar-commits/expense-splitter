import type { SavingsGoalSummary, SmartBudget, SurvivalState, UpcomingRecurringPayments } from "../api/types";
import { Link } from "react-router-dom";
import { buildReminderItems } from "../lib/reminders";

interface RemindersCardProps {
  upcoming: UpcomingRecurringPayments | null;
  survival: SurvivalState | null;
  smartBudget: SmartBudget | null;
  goals: SavingsGoalSummary[];
  incomplete?: boolean;
}

export function RemindersCard({ upcoming, survival, smartBudget, goals, incomplete = false }: RemindersCardProps) {
  const messages = buildReminderItems({ upcoming, survival, smartBudget, goals });
  return <section className="panel reminders-card" aria-labelledby="reminders-heading">
    <h2 id="reminders-heading">Reminders</h2>
    {messages.length > 0 ? <ul className="reminder-actions">{messages.map((item) => <li key={item.id}>
      <span>{item.message}</span>
      <Link to={item.to} state={item.focus ? { focusReminder: item.focus } : undefined}>{item.action} →</Link>
    </li>)}</ul> : <p>No reminders right now.</p>}
    {incomplete ? <small>Some reminders could not be loaded.</small> : null}
  </section>;
}
