import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { SavingsGoalSummary } from "../api/types";
import { api } from "../api/client";
import { Button } from "../components/Button";
import { ErrorMessage } from "../components/ErrorMessage";
import { Field } from "../components/Field";
import { Skeleton } from "../components/Skeleton";
import { useToast } from "../components/Toast";
import { formatPaise, rupeesToPaise } from "../lib/money";

function localDateInput(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function SavingsGoalsPage() {
  const { showToast } = useToast();
  const [goals, setGoals] = useState<SavingsGoalSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [newGoalOpen, setNewGoalOpen] = useState(false);
  const [goalName, setGoalName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [contributionGoalId, setContributionGoalId] = useState<string | null>(null);
  const [contributionAmount, setContributionAmount] = useState("");
  const [saving, setSaving] = useState(false);

  const loadGoals = useCallback(async () => {
    setLoading(true);
    try {
      setGoals(await api.listSavingsGoals());
      setLoadError(null);
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Could not load your goals.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadGoals(); }, [loadGoals]);

  async function createGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const targetPaise = rupeesToPaise(targetAmount);
      if (targetPaise <= 0) throw new Error("Enter a target above ₹0.");
      await api.createSavingsGoal({
        name: goalName.trim(),
        targetPaise,
        ...(targetDate ? { targetDate } : {}),
      });
      setGoalName("");
      setTargetAmount("");
      setTargetDate("");
      setNewGoalOpen(false);
      await loadGoals();
      showToast("Saved");
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Could not save this goal.");
    } finally {
      setSaving(false);
    }
  }

  async function addMoney(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!contributionGoalId) return;
    setSaving(true);
    setFormError(null);
    try {
      const amountPaise = rupeesToPaise(contributionAmount);
      if (amountPaise <= 0) throw new Error("Enter an amount above ₹0.");
      await api.addSavingsContribution(contributionGoalId, amountPaise);
      setContributionGoalId(null);
      setContributionAmount("");
      await loadGoals();
      showToast("Saved");
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Could not add this amount.");
    } finally {
      setSaving(false);
    }
  }

  return <section className="goals-page">
    <div className="page-heading">
      <div><p className="eyebrow">Little by little</p><h1>Savings goals</h1><p className="muted">Put money aside for something you want.</p></div>
      <Link className="button button-secondary goals-money-link" to="/money">My Money</Link>
    </div>

    <div className="goals-page-actions">
      <Button onClick={() => { setFormError(null); setNewGoalOpen((open) => !open); setContributionGoalId(null); }}>{newGoalOpen ? "Close" : "New goal"}</Button>
    </div>

    {newGoalOpen ? <section className="panel goal-form-panel">
      <h2>New goal</h2>
      <form className="goal-form" onSubmit={createGoal}>
        <Field label="What are you saving for?"><input className="input" required maxLength={120} value={goalName} onChange={(event) => setGoalName(event.target.value)} placeholder="Bike" /></Field>
        <Field label="Target amount (₹)"><input className="input" type="text" inputMode="decimal" required value={targetAmount} onChange={(event) => setTargetAmount(event.target.value)} placeholder="20000.00" /></Field>
        <Field label="Target date (optional)"><input className="input" type="date" min={localDateInput()} value={targetDate} onChange={(event) => setTargetDate(event.target.value)} /></Field>
        <ErrorMessage message={formError} />
        <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save goal"}</Button>
      </form>
    </section> : null}

    {loading ? <Skeleton rows={3} /> : loadError ? <ErrorMessage message={loadError} /> : goals.length === 0 ? <section className="panel goals-empty">
      <span aria-hidden="true" className="goals-empty-icon">◎</span>
      <p>Start a goal, like a bike or a trip. Tap New goal.</p>
      <Button onClick={() => setNewGoalOpen(true)}>New goal</Button>
    </section> : <div className="goals-list">
      {goals.map((goal) => <article className="panel goal-card" key={goal.id}>
        <div className="goal-card-heading"><h2>{goal.name}</h2><Button variant="secondary" disabled={goal.remainingPaise === 0} onClick={() => {
          setFormError(null);
          setContributionAmount("");
          setNewGoalOpen(false);
          setContributionGoalId(goal.id);
        }}>Add money</Button></div>
        <div className="goal-saved-amounts"><strong>{formatPaise(goal.savedPaise)}</strong><span>of {formatPaise(goal.targetPaise)}</span></div>
        <div className="goal-progress-track" role="progressbar" aria-label={`${goal.name} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={goal.progressPercent}>
          <span style={{ width: `${goal.progressPercent}%` }} />
        </div>
        <div className="goal-progress-details"><strong>{goal.progressPercent}%</strong><span>{goal.remainingPaise === 0 ? "Goal reached" : `${formatPaise(goal.remainingPaise)} to go`}</span></div>
        {goal.daysLeft !== null ? <p className="goal-days-left">{goal.daysLeft} {goal.daysLeft === 1 ? "day" : "days"} left</p> : null}
        {contributionGoalId === goal.id ? <form className="goal-contribution-form" onSubmit={addMoney}>
          <Field label="How much will you add? (₹)"><input className="input" type="text" inputMode="decimal" required autoFocus value={contributionAmount} onChange={(event) => setContributionAmount(event.target.value)} placeholder="0.00" /></Field>
          <ErrorMessage message={formError} />
          <div className="goal-form-actions"><Button type="submit" disabled={saving}>{saving ? "Saving…" : "Add money"}</Button><Button type="button" variant="secondary" onClick={() => { setContributionGoalId(null); setFormError(null); }}>Cancel</Button></div>
        </form> : null}
      </article>)}
    </div>}
  </section>;
}
