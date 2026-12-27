import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { PersonalExpense, PersonalExpenseCategory, SavingsGoalSummary, SmartBudget, SurvivalState, UpcomingRecurringPayments } from "../api/types";
import { api } from "../api/client";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { ErrorMessage } from "../components/ErrorMessage";
import { Field } from "../components/Field";
import { Skeleton } from "../components/Skeleton";
import { RemindersCard } from "../components/RemindersCard";
import { useToast } from "../components/Toast";
import { formatPaise, paiseToRupeesInput, rupeesToPaise } from "../lib/money";
import { buildCsv, type DateFilterPreset, downloadTextFile, filterBySearch, filterPersonalExpensesByDate, getDateRange, monthsInRange } from "../lib/phase2";
import { buildInsights } from "../lib/insights";

async function loadAllMonthExpenses(monthKey: string, firstPage?: Awaited<ReturnType<typeof api.listPersonalExpenses>>): Promise<PersonalExpense[]> {
  const expenses = [...(firstPage?.items ?? [])];
  let cursor = firstPage?.nextCursor ?? undefined;
  if (!firstPage) {
    const page = await api.listPersonalExpenses(monthKey, { limit: PAGE_SIZE });
    expenses.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  }
  while (cursor) {
    const page = await api.listPersonalExpenses(monthKey, { limit: PAGE_SIZE, cursor });
    expenses.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  }
  return expenses;
}

const CATEGORIES: Array<{ value: PersonalExpenseCategory; label: string; icon: string }> = [
  { value: "FOOD", label: "Food", icon: "◒" },
  { value: "TRANSPORT", label: "Transport", icon: "↗" },
  { value: "BILLS", label: "Bills", icon: "▤" },
  { value: "HEALTH", label: "Health", icon: "✚" },
  { value: "EDUCATION", label: "Learning", icon: "▱" },
  { value: "SHOPPING", label: "Shopping", icon: "◇" },
  { value: "HOME", label: "Home", icon: "⌂" },
  { value: "OTHER", label: "Other", icon: "•••" },
  { value: "SUBSCRIPTION", label: "Subscription", icon: "♫" },
];
const PAGE_SIZE = 100;

function localDateInput(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function firstOfNextMonth(): string {
  const date = new Date();
  return `${date.getFullYear() + (date.getMonth() === 11 ? 1 : 0)}-${String(date.getMonth() === 11 ? 1 : date.getMonth() + 2).padStart(2, "0")}-01`;
}

function displayDay(date: string): string {
  const dateKey = new Date(date).toISOString().slice(0, 10);
  if (dateKey === localDateInput()) return "Today";
  return new Date(date).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
}

function monthTitle(month: string): string {
  const [year = "", monthNumber = "01"] = month.split("-");
  return new Date(Number(year), Number(monthNumber) - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

function previousMonthKey(month: string): string {
  const [year = "2000", monthNumber = "01"] = month.split("-");
  const date = new Date(Date.UTC(Number(year), Number(monthNumber) - 2, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function MoneyPage() {
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [datePreset, setDatePreset] = useState<DateFilterPreset>("THIS_MONTH");
  const [customFrom, setCustomFrom] = useState(() => `${new Date().toISOString().slice(0, 7)}-01`);
  const [customTo, setCustomTo] = useState(() => localDateInput());
  const [search, setSearch] = useState("");
  const [expenses, setExpenses] = useState<PersonalExpense[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof api.getPersonalSummary>> | null>(null);
  const [smartBudget, setSmartBudget] = useState<SmartBudget | null>(null);
  const [upcomingRecurring, setUpcomingRecurring] = useState<UpcomingRecurringPayments | null>(null);
  const [survival, setSurvival] = useState<SurvivalState | null>(null);
  const [goals, setGoals] = useState<SavingsGoalSummary[]>([]);
  const [remindersIncomplete, setRemindersIncomplete] = useState(false);
  const [insightExpenses, setInsightExpenses] = useState<PersonalExpense[]>([]);
  const [previousMonthExpenses, setPreviousMonthExpenses] = useState<PersonalExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expenseFormOpen, setExpenseFormOpen] = useState(false);
  const [budgetFormOpen, setBudgetFormOpen] = useState(false);
  const [editing, setEditing] = useState<PersonalExpense | null>(null);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<PersonalExpenseCategory>("FOOD");
  const [description, setDescription] = useState("");
  const [spentOn, setSpentOn] = useState(localDateInput);
  const [budgetInput, setBudgetInput] = useState("");
  const [survivalFormOpen, setSurvivalFormOpen] = useState(false);
  const [survivalAllowance, setSurvivalAllowance] = useState("");
  const [survivalDate, setSurvivalDate] = useState(firstOfNextMonth);
  const activeRange = useMemo(() => datePreset === "CUSTOM" && (!customFrom || !customTo || customFrom > customTo)
    ? getDateRange("THIS_MONTH")
    : getDateRange(datePreset, new Date(), { from: customFrom, to: customTo }), [datePreset, customFrom, customTo]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const monthKeys = monthsInRange(activeRange);
      const [pages, nextSummary] = await Promise.all([
        Promise.all(monthKeys.map((key) => api.listPersonalExpenses(key, { limit: PAGE_SIZE }))),
        api.getPersonalSummary(month),
      ]);
      const [budgetResult, upcomingResult, survivalResult, goalsResult] = await Promise.allSettled([
        api.getSmartBudget(month),
        api.getUpcomingRecurringPayments(7),
        api.getSurvival(),
        api.listSavingsGoals(),
      ]);
      const lastMonth = previousMonthKey(month);
      const currentPageIndex = monthKeys.indexOf(month);
      const previousPageIndex = monthKeys.indexOf(lastMonth);
      const [currentInsightResult, previousInsightResult] = await Promise.allSettled([
        loadAllMonthExpenses(month, currentPageIndex >= 0 ? pages[currentPageIndex] : undefined),
        loadAllMonthExpenses(lastMonth, previousPageIndex >= 0 ? pages[previousPageIndex] : undefined),
      ]);
      setExpenses(pages.flatMap((page) => page.items));
      setNextCursor(monthKeys.length === 1 ? pages[0]?.nextCursor ?? null : null);
      setSummary(nextSummary);
      setSmartBudget(budgetResult.status === "fulfilled" ? budgetResult.value : null);
      setUpcomingRecurring(upcomingResult.status === "fulfilled" ? upcomingResult.value : null);
      setSurvival(survivalResult.status === "fulfilled" ? survivalResult.value : null);
      setGoals(goalsResult.status === "fulfilled" ? goalsResult.value : []);
      setRemindersIncomplete([budgetResult, upcomingResult, survivalResult, goalsResult].some((result) => result.status === "rejected"));
      setInsightExpenses(currentInsightResult.status === "fulfilled" ? currentInsightResult.value : []);
      setPreviousMonthExpenses(previousInsightResult.status === "fulfilled" ? previousInsightResult.value : []);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load your spending");
    } finally {
      setLoading(false);
    }
  }, [month, activeRange]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const refresh = () => { void load(); };
    window.addEventListener("expense-splitter:refresh", refresh);
    return () => window.removeEventListener("expense-splitter:refresh", refresh);
  }, [load]);

  const dateFilteredExpenses = useMemo(() => filterPersonalExpensesByDate(expenses, activeRange), [expenses, activeRange]);
  const visibleExpenses = useMemo(() => filterBySearch(dateFilteredExpenses, search, (expense) => `${expense.description ?? ""} ${expense.category}`), [dateFilteredExpenses, search]);

  const groupedExpenses = useMemo(() => {
    const groups = new Map<string, PersonalExpense[]>();
    for (const expense of visibleExpenses) {
      const key = new Date(expense.spentOn).toISOString().slice(0, 10);
      groups.set(key, [...(groups.get(key) ?? []), expense]);
    }
    return [...groups.entries()];
  }, [visibleExpenses]);
  const highestCategoryAmountPaise = Math.max(...CATEGORIES.map((item) => summary?.byCategory[item.value] ?? 0));
  const insightMessages = useMemo(() => buildInsights(insightExpenses, previousMonthExpenses), [insightExpenses, previousMonthExpenses]);

  function startNewExpense() {
    setEditing(null);
    setAmount("");
    setCategory("FOOD");
    setDescription("");
    setSpentOn(localDateInput());
    setError(null);
    setExpenseFormOpen(true);
  }

  useEffect(() => {
    const state = location.state;
    if (typeof state === "object" && state !== null && "openAddExpense" in state && state.openAddExpense === true) {
      startNewExpense();
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.key]);

  useEffect(() => {
    const state = location.state;
    if (loading || typeof state !== "object" || state === null || !("focusReminder" in state)) return;
    if (state.focusReminder === "budget") startBudgetEdit();
    else if (state.focusReminder === "survival") startSurvivalSetup();
    else return;
    navigate(location.pathname, { replace: true, state: null });
  }, [location.key, loading]);

  function startEdit(expense: PersonalExpense) {
    setEditing(expense);
    setAmount(paiseToRupeesInput(expense.amountPaise));
    setCategory(expense.category);
    setDescription(expense.description ?? "");
    setSpentOn(new Date(expense.spentOn).toISOString().slice(0, 10));
    setError(null);
    setExpenseFormOpen(true);
  }

  async function submitExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const amountPaise = rupeesToPaise(amount);
      if (amountPaise <= 0) throw new Error("Enter an amount greater than zero.");
      const spentOnIso = new Date(`${spentOn}T12:00:00.000Z`).toISOString();
      if (editing) {
        await api.updatePersonalExpense(editing.id, {
          amountPaise,
          category,
          description: description.trim() || null,
          spentOn: spentOnIso,
        });
      } else {
        await api.createPersonalExpense({
          amountPaise,
          category,
          spentOn: spentOnIso,
          ...(description.trim() ? { description: description.trim() } : {}),
        });
      }
      setExpenseFormOpen(false);
      setEditing(null);
      await load();
      showToast("Saved");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save spending");
    } finally {
      setSaving(false);
    }
  }

  async function deleteExpense(expense: PersonalExpense) {
    if (!window.confirm("Remove this spending entry? You can’t undo this here.")) return;
    setError(null);
    try {
      await api.deletePersonalExpense(expense.id);
      await load();
      showToast("Deleted");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove spending");
    }
  }

  function startBudgetEdit() {
    setBudgetInput(summary?.budget ? paiseToRupeesInput(summary.budget.limitPaise) : "");
    setBudgetFormOpen(true);
    setError(null);
  }

  async function submitBudget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const limitPaise = rupeesToPaise(budgetInput);
      if (limitPaise <= 0) throw new Error("Budget must be greater than zero.");
      await api.setPersonalBudget(month, limitPaise);
      setBudgetFormOpen(false);
      await load();
      showToast("Saved");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the budget");
    } finally {
      setSaving(false);
    }
  }

  function startSurvivalSetup() {
    setSurvivalAllowance(survival?.plan ? paiseToRupeesInput(survival.plan.allowancePaise) : "");
    setSurvivalDate(survival?.plan ? survival.plan.nextAllowanceDate.slice(0, 10) : firstOfNextMonth());
    setError(null);
    setSurvivalFormOpen(true);
  }

  async function submitSurvival(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (survivalDate < localDateInput()) throw new Error("Next allowance date must be today or later.");
      const allowancePaise = rupeesToPaise(survivalAllowance);
      if (allowancePaise <= 0) throw new Error("Allowance must be greater than zero.");
      await api.setSurvival({ nextAllowanceDate: survivalDate, allowancePaise });
      setSurvivalFormOpen(false);
      await load();
      showToast("Saved");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your allowance plan");
    } finally { setSaving(false); }
  }

  async function loadMore() {
    if (!nextCursor) return;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await api.listPersonalExpenses(month, { limit: PAGE_SIZE, cursor: nextCursor });
      setExpenses((current) => [...current, ...page.items]);
      setNextCursor(page.nextCursor);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load more spending");
    } finally {
      setLoadingMore(false);
    }
  }

  async function exportFilteredExpenses() {
    setExporting(true);
    setError(null);
    try {
      const all: PersonalExpense[] = [];
      for (const key of monthsInRange(activeRange)) {
        let cursor: string | undefined;
        do {
          const page = await api.listPersonalExpenses(key, { limit: PAGE_SIZE, ...(cursor ? { cursor } : {}) });
          all.push(...page.items);
          cursor = page.nextCursor ?? undefined;
        } while (cursor);
      }
      const filtered = filterBySearch(filterPersonalExpensesByDate(all, activeRange), search, (expense) => `${expense.description ?? ""} ${expense.category}`);
      const csv = buildCsv(["date", "description", "category", "amount"], filtered.map((expense) => [expense.spentOn.slice(0, 10), expense.description ?? "", expense.category, paiseToRupeesInput(expense.amountPaise)]));
      downloadTextFile("my-filtered-spending.csv", csv);
      showToast("CSV exported");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not export spending");
    } finally { setExporting(false); }
  }

  return (
    <section className="money-module">
      <div className="money-header">
        <div>
          <p className="eyebrow">Just for you</p>
          <h1>My Money</h1>
          <p className="money-prompt">How much did you spend?</p>
        </div>
        <div className="money-header-tools">
          <div className="money-shortcut-links"><Link className="button button-secondary repeat-bills-link" to="/money/recurring">Repeat bills</Link><Link className="button button-secondary goals-shortcut-link" to="/goals">Goals</Link></div>
          <label className="month-picker">
            <span className="sr-only">Choose a month</span>
            <input type="month" value={month} onChange={(event) => {
              const nextMonth = event.target.value;
              if (!nextMonth) return;
              setMonth(nextMonth);
              setDatePreset("CUSTOM");
              setCustomFrom(`${nextMonth}-01`);
              const [year, monthNumber] = nextMonth.split("-").map(Number);
              setCustomTo(`${year}-${String(monthNumber).padStart(2, "0")}-${String(new Date(year ?? 2000, monthNumber ?? 1, 0).getDate()).padStart(2, "0")}`);
            }} />
          </label>
        </div>
      </div>

      <label className="search-control"><span className="sr-only">Search spending</span><input className="input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search spending" /><button className="clear-search" type="button" aria-label="Clear search" onClick={() => setSearch("")}>×</button></label>
      <div className="date-filter-chips" role="group" aria-label="Filter spending by date">
        {([["THIS_WEEK", "This week"], ["THIS_MONTH", "This month"], ["LAST_MONTH", "Last month"], ["CUSTOM", "Custom"]] as Array<[DateFilterPreset, string]>).map(([value, label]) => <button type="button" className={`date-filter-chip ${datePreset === value ? "selected" : ""}`} aria-pressed={datePreset === value} key={value} onClick={() => {
          setDatePreset(value);
          if (value !== "CUSTOM") setMonth(getDateRange(value).from.slice(0, 7));
        }}>{label}</button>)}
      </div>
      {datePreset === "CUSTOM" ? <div className="custom-date-range"><Field label="From"><input className="input" type="date" value={customFrom} max={customTo} onChange={(event) => { setCustomFrom(event.target.value); if (event.target.value) setMonth(event.target.value.slice(0, 7)); }} /></Field><Field label="To"><input className="input" type="date" value={customTo} min={customFrom} onChange={(event) => setCustomTo(event.target.value)} /></Field></div> : null}

      {loading ? <Skeleton rows={5} /> : <>
        <ErrorMessage message={error} />
        <div className="money-summary-grid">
          <section className="panel money-total-card">
            <span className="money-kicker">Spent in {monthTitle(month)}</span>
            <strong className="money-total">{formatPaise(summary?.totalSpentPaise ?? 0)}</strong>
            <span className="money-kicker">{summary?.count ?? 0} {summary?.count === 1 ? "entry" : "entries"}</span>
          </section>
          <section className="panel budget-card">
            <span className="money-kicker">Monthly budget</span>
            {summary?.budget ? <>
              <strong className={`budget-remaining ${(summary.budget.remainingPaise ?? 0) < 0 ? "over-budget" : ""}`}>
                {summary.budget.remainingPaise < 0
                  ? `You're ${formatPaise(-summary.budget.remainingPaise)} over budget.`
                  : `You have ${formatPaise(summary.budget.remainingPaise)} left this month.`}
              </strong>
              <span className="money-kicker">Limit: {formatPaise(summary.budget.limitPaise)}</span>
              <Button variant="secondary" onClick={startBudgetEdit}>Change budget</Button>
            </> : <>
              <strong className="budget-remaining">Set a monthly budget</strong>
              <Button onClick={startBudgetEdit}>Set a monthly budget</Button>
            </>}
          </section>
        </div>

        {budgetFormOpen ? <section className="panel money-form-panel">
          <div className="section-title"><h2>{summary?.budget ? "Change your budget" : "Set a monthly budget"}</h2><Button variant="secondary" onClick={() => setBudgetFormOpen(false)}>Close</Button></div>
          <form className="money-entry-form" onSubmit={submitBudget}>
            <Field label="Monthly limit (₹)"><input className="input" type="text" inputMode="decimal" required value={budgetInput} onChange={(event) => setBudgetInput(event.target.value)} placeholder="0.00" /></Field>
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save budget"}</Button>
          </form>
        </section> : null}

        <div className="money-section-heading">
          <div><p className="eyebrow">Your spending</p><h2>Where did it go?</h2></div>
          <div className="money-page-actions"><Button variant="secondary" disabled={visibleExpenses.length === 0 || exporting} onClick={() => void exportFilteredExpenses()}>{exporting ? "Exporting…" : "Export CSV"}</Button><Button className="add-spending-button" onClick={startNewExpense}><span aria-hidden="true">＋</span> Add spending</Button></div>
        </div>

        {expenseFormOpen ? <section className="panel money-form-panel">
          <div className="section-title"><h2>{editing ? "Change this entry" : "Add spending"}</h2><Button variant="secondary" onClick={() => { setExpenseFormOpen(false); setEditing(null); }}>Close</Button></div>
          <form className="money-entry-form" onSubmit={submitExpense}>
            <Field label="How much did you spend? (₹)">
              <input className="input money-amount-input" type="text" inputMode="decimal" required value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" />
            </Field>
            <fieldset className="category-fieldset">
              <legend>Where did it go?</legend>
              <div className="category-chips">
                {CATEGORIES.map((item) => <button className={`category-chip ${category === item.value ? "selected" : ""}`} type="button" key={item.value} aria-pressed={category === item.value} onClick={() => setCategory(item.value)}>
                  <span aria-hidden="true">{item.icon}</span>{item.label}
                </button>)}
              </div>
            </fieldset>
            <Field label="Date"><input className="input" type="date" required value={spentOn} onChange={(event) => setSpentOn(event.target.value)} /></Field>
            <Field label="Note (optional)"><input className="input" type="text" maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What was it for?" /></Field>
            <ErrorMessage message={error} />
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Add spending"}</Button>
          </form>
        </section> : null}

        <section className="panel category-breakdown">
          <h2>Spending by place</h2>
          {(summary?.totalSpentPaise ?? 0) === 0 ? <p className="category-breakdown-empty">No spending yet this month</p> : CATEGORIES.map((item) => {
            const amountPaise = summary?.byCategory[item.value] ?? 0;
            const percent = highestCategoryAmountPaise > 0 ? Number(BigInt(amountPaise) * 10000n / BigInt(highestCategoryAmountPaise)) / 100 : 0;
            return <div className={`category-bar-row ${amountPaise === 0 ? "is-empty" : ""}`} key={item.value}>
              <div className="category-bar-label">
                <span className="category-bar-name"><span className="category-inline-icon" aria-hidden="true">{item.icon}</span>{item.label}</span>
                <strong className="category-bar-amount">{formatPaise(amountPaise)}</strong>
              </div>
              <div className="category-track" aria-label={`${item.label}: ${formatPaise(amountPaise)}`}><span style={{ width: `${percent}%` }} /></div>
            </div>;
          })}
        </section>

        {upcomingRecurring && upcomingRecurring.items.length > 0 ? <section className="panel recurring-coming-up">
          <div className="section-title"><h2>Coming up</h2><Link to="/money/recurring">Repeat bills</Link></div>
          {upcomingRecurring.items.slice(0, 3).map((payment) => <div className="coming-up-row" key={payment.id}>
            <strong>{payment.name} {formatPaise(payment.amountPaise)}</strong>
            <span>{payment.daysUntilDue === 0 ? "due today" : `due in ${payment.daysUntilDue} ${payment.daysUntilDue === 1 ? "day" : "days"}`}</span>
          </div>)}
        </section> : null}

        <RemindersCard upcoming={upcomingRecurring} survival={survival} smartBudget={smartBudget} goals={goals} incomplete={remindersIncomplete} />

        {insightMessages.length > 0 ? <section className="panel insights-card" aria-labelledby="insights-heading">
          <h2 id="insights-heading">Insights</h2>
          <ul>{insightMessages.map((message) => <li key={message}>{message}</li>)}</ul>
        </section> : null}

        <section className={`panel survival-card ${survival?.calculation ? `survival-${survival.calculation.status.toLowerCase()}` : ""}`} aria-live="polite">
          <div className="section-title"><h2>Survival</h2>{survival?.plan ? <Button variant="secondary" onClick={startSurvivalSetup}>Change plan</Button> : null}</div>
          {!survival?.plan || !survival.calculation ? <>
            <p>Set your next allowance date to see how much you can spend each day.</p>
            <Button onClick={startSurvivalSetup}>Set up</Button>
          </> : <>
            {survival.calculation.status === "RUN_OUT" && survival.calculation.runOutDate ? <p className="survival-run-out">At this pace, money runs out on {new Date(survival.calculation.runOutDate).toLocaleDateString("en-IN", { day: "numeric", month: "long" })}. Slow down until your allowance.</p> : null}
            <strong className="survival-daily">{survival.calculation.safePerDayPaise === null ? "Your allowance arrives today" : `You can spend ${formatPaise(survival.calculation.safePerDayPaise)} a day`}</strong>
            <p className="survival-subtext">Next allowance in {survival.calculation.daysUntilAllowance} days. {formatPaise(survival.calculation.safeToSpendPaise)} is safe after bills.</p>
            <p className="survival-bills">{formatPaise(survival.calculation.upcomingBillsPaise)} in bills due</p>
          </>}
        </section>

        {survivalFormOpen ? <section className="panel money-form-panel survival-editor">
          <div className="section-title"><h2>Next allowance</h2><Button variant="secondary" onClick={() => setSurvivalFormOpen(false)}>Close</Button></div>
          <form className="money-entry-form" onSubmit={submitSurvival}>
            <Field label="Allowance amount (₹)"><input className="input" type="text" inputMode="decimal" required value={survivalAllowance} onChange={(event) => setSurvivalAllowance(event.target.value)} placeholder="0.00" /></Field>
            <Field label="Next allowance date"><input className="input" type="date" min={localDateInput()} required value={survivalDate} onChange={(event) => setSurvivalDate(event.target.value)} /></Field>
            <ErrorMessage message={error} />
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save plan"}</Button>
          </form>
        </section> : null}

        {smartBudget ? <section className={`panel smart-budget-card smart-budget-${smartBudget.status.toLowerCase()}`} aria-live="polite">
          <p className="smart-budget-label">Smart Budget</p>
          {smartBudget.status === "NO_BUDGET" ? <>
            <strong className="smart-budget-headline">Set your monthly allowance to see your daily limit</strong>
            <Button onClick={startBudgetEdit}>Set monthly allowance</Button>
          </> : <>
            {smartBudget.status === "OVER" && smartBudget.remainingPaise !== null ? <strong className="smart-budget-over-message">
              You’re {formatPaise(-smartBudget.remainingPaise)} over budget. Try spending less for the rest of the month.
            </strong> : null}
            <strong className="smart-budget-headline">
              {smartBudget.dailyAllowancePaise === null ? "No daily amount for this month" : `You can spend ${formatPaise(smartBudget.dailyAllowancePaise)} a day`}
            </strong>
            <span className="smart-budget-subtext">
              {smartBudget.daysLeft} days left. {smartBudget.remainingPaise === null ? "" : `${formatPaise(smartBudget.remainingPaise)} left this month.`}
            </span>
          </>}
        </section> : null}

        <section className="daily-expenses">
          <h2>Spending entries</h2>
          {visibleExpenses.length === 0 ? <div className="panel money-empty-state"><p>{search || datePreset !== "THIS_MONTH" ? "No spending matches those filters." : "Nothing added yet. Tap Add spending to start."}</p><Button onClick={startNewExpense}>Add spending</Button></div> : groupedExpenses.map(([day, items]) => <section className="day-group" key={day}>
            <h3>{displayDay(`${day}T12:00:00.000Z`)}</h3>
            <div className="panel day-expense-list">
              {items.map((expense) => <article className="personal-expense-row" key={expense.id}>
                <div className="personal-expense-icon" aria-hidden="true">{CATEGORIES.find((item) => item.value === expense.category)?.icon ?? "•"}</div>
                <div className="personal-expense-details"><strong>{expense.description || CATEGORIES.find((item) => item.value === expense.category)?.label || "Spending"}</strong><span>{CATEGORIES.find((item) => item.value === expense.category)?.label}</span></div>
                <div className="personal-expense-actions"><strong>{formatPaise(expense.amountPaise)}</strong><div><Button variant="secondary" onClick={() => startEdit(expense)}>Edit</Button><Button variant="danger" onClick={() => void deleteExpense(expense)}>Delete</Button></div></div>
              </article>)}
            </div>
          </section>)}
          {nextCursor ? <Button className="button-wide" variant="secondary" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? "Loading…" : "Load more"}</Button> : null}
        </section>
      </>}
    </section>
  );
}
