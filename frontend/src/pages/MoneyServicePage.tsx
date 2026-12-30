import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import type { PersonalExpense, PersonalMoneySummary, SmartBudget, SurvivalState } from "../api/types";
import { formatPaise, paiseToRupeesInput, rupeesToPaise } from "../lib/money";

const titles: Record<string, string> = {
  passbook: "Passbook", "daily-limit": "Daily limit", survival: "Survival mode", categories: "Spending categories",
};
function monthKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function MoneyServicePage() {
  const { view = "" } = useParams();
  const [month, setMonth] = useState(monthKey);
  const [summary, setSummary] = useState<PersonalMoneySummary | null>(null);
  const [smart, setSmart] = useState<SmartBudget | null>(null);
  const [survival, setSurvival] = useState<SurvivalState | null>(null);
  const [entries, setEntries] = useState<PersonalExpense[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setSummary(null); setSmart(null); setSurvival(null); setEntries([]); setCursor(null);
    const load = async () => {
      if (view === "passbook") {
        const page = await api.listPersonalExpenses(month, { limit: 50 });
        if (active) { setEntries(page.items); setCursor(page.nextCursor); }
      } else if (view === "categories") {
        const data = await api.getPersonalSummary(month);
        if (active) setSummary(data);
      } else if (view === "daily-limit") {
        const data = await api.getSmartBudget(month);
        if (active) { setSmart(data); setAmount(data.limitPaise === null ? "" : paiseToRupeesInput(data.limitPaise)); }
      } else if (view === "survival") {
        const data = await api.getSurvival();
        if (active) {
          setSurvival(data); setAmount(data.plan ? paiseToRupeesInput(data.plan.allowancePaise) : "");
          setDate(data.plan?.nextAllowanceDate.slice(0, 10) ?? "");
        }
      }
    };
    void load().catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Could not load this service."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [view, month, revision]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSaving(true);
    try {
      const paise = rupeesToPaise(amount);
      if (paise <= 0) throw new Error("Enter an amount greater than zero.");
      if (view === "daily-limit") await api.setPersonalBudget(month, paise);
      else if (view === "survival") await api.setSurvival({ allowancePaise: paise, nextAllowanceDate: date });
      setRevision((value) => value + 1);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save."); }
    finally { setSaving(false); }
  }

  async function loadMore() {
    if (!cursor) return;
    setSaving(true);
    try {
      const page = await api.listPersonalExpenses(month, { limit: 50, cursor });
      setEntries((items) => [...items, ...page.items]); setCursor(page.nextCursor);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load more entries."); }
    finally { setSaving(false); }
  }

  if (!titles[view]) return <Link to="/money">Back to My Money</Link>;
  return <section className="stack">
    <div className="page-heading"><div><p className="eyebrow"><Link to="/money">My Money</Link> /</p><h1>{titles[view]}</h1></div></div>
    {view !== "survival" ? <label className="field"><span className="field-label">Month</span><input className="input" type="month" value={month} onChange={(event) => { if (event.target.value) setMonth(event.target.value); }} /></label> : null}
    {error ? <p role="alert" className="error-message">{error}</p> : null}
    {loading ? <p>Loading…</p> : <>
      {view === "passbook" ? <section className="panel stack">
        <h2>Transaction history</h2>
        <input className="input" placeholder="Search loaded entries" value={search} onChange={(event) => setSearch(event.target.value)} />
        {entries.filter((entry) => `${entry.description ?? ""} ${entry.category}`.toLowerCase().includes(search.toLowerCase())).map((entry) =>
          <div className="split-service-row" key={entry.id}><span>{entry.description || entry.category}<small> · {entry.spentOn.slice(0, 10)}</small></span><strong>{formatPaise(entry.amountPaise)}</strong></div>)}
        {!entries.length ? <p>No entries for this month.</p> : null}
        {cursor ? <button className="button button-secondary" disabled={saving} onClick={() => void loadMore()}>Load more</button> : null}
        <Link to="/money">Manage spending entries</Link>
      </section> : null}
      {view === "categories" ? <section className="panel stack">
        <h2>Spending by category</h2><strong>{formatPaise(summary?.totalSpentPaise ?? 0)} total</strong>
        {Object.entries(summary?.byCategory ?? {}).sort((a, b) => b[1] - a[1]).map(([category, value]) =>
          <div className="category-bar-row" key={category}><div className="category-bar-label"><span>{category}</span><strong>{formatPaise(value)}</strong></div>
            <div className="category-track"><span style={{ width: `${summary?.totalSpentPaise ? value / summary.totalSpentPaise * 100 : 0}%` }} /></div></div>)}
      </section> : null}
      {view === "daily-limit" ? <section className="panel stack">
        <h2>Daily spending allowance</h2>
        <strong>{smart?.dailyAllowancePaise != null ? formatPaise(smart.dailyAllowancePaise) + " per day" : "Set a monthly budget"}</strong>
        <p>{smart?.daysLeft ?? 0} days left this month.</p>
        <form className="form-grid" onSubmit={save}><label className="field"><span className="field-label">Monthly budget (₹)</span><input className="input" inputMode="decimal" required value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
          <button className="button button-primary" disabled={saving}>Save budget</button></form>
      </section> : null}
      {view === "survival" ? <section className="panel stack">
        <h2>Until your next allowance</h2>
        <p>{survival?.calculation?.safePerDayPaise != null ? `Safe to spend ${formatPaise(survival.calculation.safePerDayPaise)} per day.` : "Set up your next allowance to calculate a daily amount."}</p>
        <form className="form-grid" onSubmit={save}>
          <label className="field"><span className="field-label">Allowance (₹)</span><input className="input" inputMode="decimal" required value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
          <label className="field"><span className="field-label">Next allowance date</span><input className="input" type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></label>
          <button className="button button-primary" disabled={saving}>Save plan</button>
        </form>
      </section> : null}
    </>}
    <Link className="button button-secondary" to="/home">Back to home</Link>
  </section>;
}
