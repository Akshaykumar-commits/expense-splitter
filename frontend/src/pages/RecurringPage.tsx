import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { PersonalExpenseCategory, RecurringPayment } from "../api/types";
import { api } from "../api/client";
import { Button } from "../components/Button";
import { ErrorMessage } from "../components/ErrorMessage";
import { Field } from "../components/Field";
import { useToast } from "../components/Toast";
import { formatPaise, paiseToRupeesInput, rupeesToPaise } from "../lib/money";

const categories: Array<{ value: PersonalExpenseCategory; label: string }> = [
  { value: "FOOD", label: "Food" }, { value: "TRANSPORT", label: "Transport" },
  { value: "BILLS", label: "Bills" }, { value: "HEALTH", label: "Health" },
  { value: "EDUCATION", label: "Learning" }, { value: "SHOPPING", label: "Shopping" },
  { value: "HOME", label: "Home" }, { value: "OTHER", label: "Other" },
  { value: "SUBSCRIPTION", label: "Subscription" },
];

export function RecurringPage() {
  const { showToast } = useToast();
  const [payments, setPayments] = useState<RecurringPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<RecurringPayment | null>(null);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<PersonalExpenseCategory>("BILLS");
  const [day, setDay] = useState("1");
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<"ALL" | "SUBSCRIPTION">("ALL");

  const load = useCallback(async () => {
    setLoading(true);
    try { setPayments(await api.listRecurringPayments()); setError(null); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load repeat bills"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const subscriptionTotal = payments.filter((payment) => payment.active && payment.category === "SUBSCRIPTION")
    .reduce((total, payment) => total + BigInt(payment.amountPaise), 0n);
  const monthlySubscriptionsPaise = Number(subscriptionTotal);
  const yearlySubscriptionsPaise = Number(subscriptionTotal * 12n);
  const visiblePayments = payments.filter((payment) => filter === "ALL" || payment.category === "SUBSCRIPTION");

  function resetForm() {
    setEditing(null); setName(""); setAmount(""); setCategory("BILLS"); setDay("1");
  }
  function startEdit(payment: RecurringPayment) {
    setEditing(payment); setName(payment.name); setAmount(paiseToRupeesInput(payment.amountPaise));
    setCategory(payment.category); setDay(String(payment.dayOfMonth)); window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(null);
    try {
      const input = { name: name.trim(), amountPaise: rupeesToPaise(amount), category, dayOfMonth: Number(day) };
      if (input.amountPaise <= 0 || input.dayOfMonth < 1 || input.dayOfMonth > 28) throw new Error("Enter an amount and a due day from 1 to 28.");
      if (editing) await api.updateRecurringPayment(editing.id, input);
      else await api.createRecurringPayment(input);
      resetForm(); await load(); showToast("Saved");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save repeat bill"); }
    finally { setSaving(false); }
  }
  async function toggle(payment: RecurringPayment) {
    try { await api.updateRecurringPayment(payment.id, { active: !payment.active }); await load(); showToast(payment.active ? "Paused" : "Saved"); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update repeat bill"); }
  }
  async function remove(payment: RecurringPayment) {
    if (!window.confirm(`Pause “${payment.name}” and stop future entries?`)) return;
    try { await api.deleteRecurringPayment(payment.id); await load(); showToast("Paused"); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not stop repeat bill"); }
  }

  return <section className="recurring-page">
    <div className="page-heading"><div><p className="eyebrow">My Money</p><h1>Repeat bills</h1></div><Link className="button button-secondary" to="/money">Back to My Money</Link></div>
    <ErrorMessage message={error} />
    <section className="panel recurring-editor">
      <h2>{editing ? "Change repeat bill" : "Add a repeat bill"}</h2>
      <form onSubmit={(event) => void submit(event)}>
        <Field label="Bill name"><input className="input" required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} placeholder="Rent" /></Field>
        <Field label="Amount (₹)"><input className="input" required inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="8000.00" /></Field>
        <Field label="Category"><select className="select" value={category} onChange={(event) => setCategory(event.target.value as PersonalExpenseCategory)}>{categories.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</select></Field>
        <Field label="Due on day (1–28)"><input className="input" required type="number" min="1" max="28" step="1" value={day} onChange={(event) => setDay(event.target.value)} /></Field>
        <div className="recurring-form-actions"><Button type="submit" disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Add repeat bill"}</Button>{editing ? <Button type="button" variant="secondary" onClick={resetForm}>Cancel</Button> : null}</div>
      </form>
    </section>
    <section className="panel subscription-summary">
      <h2>Subscriptions</h2>
      <p>Netflix, Spotify, and more.</p>
      <strong>Monthly total: {Number.isSafeInteger(monthlySubscriptionsPaise) ? formatPaise(monthlySubscriptionsPaise) : "Amount too large"}</strong>
      <strong>Yearly cost: {Number.isSafeInteger(yearlySubscriptionsPaise) ? formatPaise(yearlySubscriptionsPaise) : "Amount too large"}</strong>
    </section>
    <div className="subscription-filter" role="group" aria-label="Filter repeat bills">
      <Button type="button" variant={filter === "ALL" ? "primary" : "secondary"} aria-pressed={filter === "ALL"} onClick={() => setFilter("ALL")}>All repeat bills</Button>
      <Button type="button" variant={filter === "SUBSCRIPTION" ? "primary" : "secondary"} aria-pressed={filter === "SUBSCRIPTION"} onClick={() => setFilter("SUBSCRIPTION")}>Subscriptions</Button>
    </div>
    {loading ? <p className="muted">Loading repeat bills…</p> : visiblePayments.length === 0 ? <section className="panel recurring-empty"><p>{filter === "SUBSCRIPTION" ? "No subscriptions yet." : "No repeat bills yet."}</p></section> : <div className="recurring-list">
      {visiblePayments.map((payment) => <article className={`panel recurring-row ${payment.active ? "" : "is-paused"}`} key={payment.id}>
        <div><h2>{payment.name}</h2><span className="recurring-due">Due on the {payment.dayOfMonth}{payment.dayOfMonth === 1 ? "st" : payment.dayOfMonth === 2 ? "nd" : payment.dayOfMonth === 3 ? "rd" : "th"}</span>{!payment.active ? <span className="recurring-paused">Paused</span> : null}</div>
        <strong>{formatPaise(payment.amountPaise)}</strong>
        <div className="recurring-row-actions"><Button variant="secondary" onClick={() => startEdit(payment)}>Edit</Button><Button variant="secondary" onClick={() => void toggle(payment)}>{payment.active ? "Pause" : "Resume"}</Button><Button variant="danger" onClick={() => void remove(payment)}>Delete</Button></div>
      </article>)}
    </div>}
  </section>;
}
