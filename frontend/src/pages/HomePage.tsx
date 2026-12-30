import { useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { Link } from "react-router-dom";
import { api, getCurrentUserId } from "../api/client";
import type { Group, GroupBalances, PersonalExpense, PersonalMoneySummary, SavingsGoalSummary, SmartBudget, SurvivalState, UpcomingRecurringPayments } from "../api/types";
import { Skeleton } from "../components/Skeleton";
import { RemindersCard } from "../components/RemindersCard";
import { formatPaise } from "../lib/money";

interface DashboardSection<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

type SectionSetter<T> = Dispatch<SetStateAction<DashboardSection<T>>>;

function emptySection<T>(): DashboardSection<T> {
  return { data: null, loading: true, error: null };
}

function monthName(month: string): string {
  const [year = "", monthNumber = "01"] = month.split("-");
  return new Date(Number(year), Number(monthNumber) - 1, 1).toLocaleDateString("en-IN", { month: "long" });
}

function categoryName(category: PersonalExpense["category"]): string {
  return category.toLowerCase().split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}

const categoryColors: Record<PersonalExpense["category"], string> = {
  FOOD: "#35BDF5", TRANSPORT: "#A855F7", BILLS: "#FBBF24", HEALTH: "#45E69A",
  EDUCATION: "#FB7185", SHOPPING: "#818CF8", HOME: "#2DD4BF", OTHER: "#94A3B8", SUBSCRIPTION: "#C084FC",
};

interface SplitDashboard {
  groups: Group[];
  balances: Array<{ group: Group; amountPaise: number }>;
  owedPaise: number;
  owesPaise: number;
}

async function getSplitDashboard(): Promise<SplitDashboard> {
  const userId = getCurrentUserId();
  if (!userId) throw new Error("Choose a user to see your balances.");
  const groups = await api.listGroups();
  const results: GroupBalances[] = await Promise.all(groups.map((group) => api.getBalances(group.id)));
  let owed = 0n;
  let owes = 0n;
  const balances = groups.map((group, index) => {
    const amount = BigInt(results[index]?.balances[userId] ?? 0);
    if (amount > 0n) owed += amount;
    if (amount < 0n) owes += -amount;
    const amountPaise = Number(amount);
    if (!Number.isSafeInteger(amountPaise)) throw new Error("Balance is too large to display.");
    return { group, amountPaise };
  });
  const owedPaise = Number(owed);
  const owesPaise = Number(owes);
  if (!Number.isSafeInteger(owedPaise) || !Number.isSafeInteger(owesPaise)) throw new Error("Balance is too large to display.");
  return { groups, balances, owedPaise, owesPaise };
}

function sectionError(message: string) {
  return <p className="home-section-error" role="status">{message}</p>;
}

export function HomePage() {
  const [summary, setSummary] = useState<DashboardSection<PersonalMoneySummary>>(emptySection);
  const [survival, setSurvival] = useState<DashboardSection<SurvivalState>>(emptySection);
  const [smartBudget, setSmartBudget] = useState<DashboardSection<SmartBudget>>(emptySection);
  const [upcoming, setUpcoming] = useState<DashboardSection<UpcomingRecurringPayments>>(emptySection);
  const [splitTotal, setSplitTotal] = useState<DashboardSection<SplitDashboard>>(emptySection);
  const [recent, setRecent] = useState<DashboardSection<PersonalExpense[]>>(emptySection);
  const [goals, setGoals] = useState<DashboardSection<SavingsGoalSummary[]>>(emptySection);

  useEffect(() => {
    let active = true;
    const month = new Date().toISOString().slice(0, 7);
    const loadSection = <T,>(load: () => Promise<T>, update: SectionSetter<T>) => {
      update({ data: null, loading: true, error: null });
      void load().then((data) => {
        if (active) update({ data, loading: false, error: null });
      }).catch(() => {
        if (active) update({ data: null, loading: false, error: "Could not load this section. Try again later." });
      });
    };
    loadSection(() => api.getPersonalSummary(month), setSummary);
    loadSection(() => api.getSurvival(), setSurvival);
    loadSection(() => api.getSmartBudget(month), setSmartBudget);
    loadSection(() => api.getUpcomingRecurringPayments(7), setUpcoming);
    loadSection(() => api.listSavingsGoals(), setGoals);
    loadSection(getSplitDashboard, setSplitTotal);
    loadSection(async () => (await api.listPersonalExpenses(month, { limit: 5 })).items, setRecent);
    return () => { active = false; };
  }, []);

  const recents = recent.data ?? [];
  const remindersLoading = upcoming.loading || survival.loading || smartBudget.loading || goals.loading;
  const remindersIncomplete = Boolean(upcoming.error || survival.error || smartBudget.error || goals.error);
  const categoryRows = summary.data
    ? (Object.entries(summary.data.byCategory) as Array<[PersonalExpense["category"], number]>)
      .filter(([, amount]) => amount > 0)
      .sort((a, b) => b[1] - a[1])
    : [];
  let categoryOffset = 0;
  const categoryGradient = categoryRows.length > 0 && summary.data
    ? `conic-gradient(${categoryRows.map(([category, amount]) => {
      const start = categoryOffset;
      categoryOffset += amount / Math.max(1, summary.data!.totalSpentPaise) * 100;
      return `${categoryColors[category]} ${start}% ${categoryOffset}%`;
    }).join(", ")})`
    : "conic-gradient(#26304f 0 100%)";
  const budgetBanter = summary.data?.budget
    ? summary.data.budget.remainingPaise < 0
      ? "Your budget has left the chat. It said it needs space."
      : summary.data.budget.remainingPaise === 0
        ? "Budget: fully booked. Your wallet: please respect the boundaries."
        : summary.data.budget.remainingPaise < summary.data.budget.limitPaise * 0.2
          ? "Final-boss-level budget management from here on. You’ve got this."
          : "Still under budget. Being responsible looks suspiciously good on you."
    : "No budget set. Financially mysterious. A little chaotic. Respect.";
  const topCategory = categoryRows[0]?.[0];
  const categoryBanter = topCategory
    ? `${categoryName(topCategory)} is leading the plot at ${formatPaise(categoryRows[0]?.[1] ?? 0)}. The receipts have spoken.`
    : "No spending to roast yet. Suspiciously responsible behavior.";
  const splitNetPaise = (splitTotal.data?.owedPaise ?? 0) - (splitTotal.data?.owesPaise ?? 0);
  return (
    <section className="home-page home-dashboard">
      <p className="eyebrow paytm-home-eyebrow">Your money, your way</p>
      <h1 className="paytm-home-title">A little more in control.</h1>
      <Link className="scan-home-banner" to="/scan">
        <span className="scan-home-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5M7 12h10" /></svg></span>
        <span><strong>Scan to pay</strong><small>Scan or upload a UPI QR code</small></span><span aria-hidden="true">→</span>
      </Link>

      <section className="paytm-dashboard-hero" aria-label="Your money summary">
        <article className="paytm-hero-money">
          <span className="paytm-hero-kicker">My Money <span aria-hidden="true">·</span> {monthName(new Date().toISOString().slice(0, 7))}</span>
          <h2>Remaining</h2>
          {summary.loading ? <Skeleton rows={2} /> : summary.error ? sectionError(summary.error) : summary.data ? <>
            <strong className="paytm-hero-amount">{formatPaise(summary.data.budget?.remainingPaise ?? 0)}</strong>
            <div className="paytm-budget-progress"><span style={{ width: `${summary.data.budget ? Math.max(0, Math.min(100, (summary.data.totalSpentPaise / Math.max(1, summary.data.budget.limitPaise)) * 100)) : 0}%` }} /></div>
            <div className="paytm-hero-meta"><span>Monthly budget</span><strong>{summary.data.budget ? formatPaise(summary.data.budget.limitPaise) : "Not set"}</strong></div>
          </> : null}
          {smartBudget.loading ? null : smartBudget.data?.dailyAllowancePaise !== null && smartBudget.data ? <p className="paytm-safe-daily">Safe daily limit <strong>{formatPaise(smartBudget.data.dailyAllowancePaise ?? 0)} / day</strong></p> : null}
        </article>
        <article className="paytm-hero-split">
          <span className="paytm-hero-kicker">Split balance</span>
          <h2>With your people</h2>
          {splitTotal.loading ? <Skeleton rows={2} /> : splitTotal.error ? sectionError(splitTotal.error) : <>
            <div className="paytm-split-pair"><span>Owed to you</span><strong className="paytm-positive">{formatPaise(splitTotal.data?.owedPaise ?? 0)}</strong></div>
            <div className="paytm-split-pair"><span>You owe</span><strong className="paytm-negative">{formatPaise(splitTotal.data?.owesPaise ?? 0)}</strong></div>
            <Link to="/groups" className="paytm-text-link">See groups <span aria-hidden="true">→</span></Link>
            <Link to="/money/view/survival" className="paytm-survival-link"><span>Survival Mode</span><span className={`paytm-toggle ${survival.data?.plan ? "is-on" : ""}`} aria-hidden="true"><i /></span></Link>
          </>}
        </article>
      </section>

      <PaytmServiceHub />

      <section className="paytm-group-strip" aria-label="Active groups">
        <div className="home-section-heading"><div><span className="home-card-kicker">Split with friends</span><h2>Active groups</h2></div><Link to="/groups">All groups <span aria-hidden="true">→</span></Link></div>
        {splitTotal.loading ? <Skeleton rows={2} /> : splitTotal.error ? sectionError(splitTotal.error) : splitTotal.data?.groups.length ? splitTotal.data.balances.slice(0, 4).map(({ group, amountPaise }) => <Link className="paytm-group-row" to={`/groups/${group.id}`} key={group.id}>
          <span className="paytm-group-avatar" aria-hidden="true">{group.name.trim().charAt(0).toUpperCase()}</span><span className="paytm-group-name"><strong>{group.name}</strong><small>{group.members?.length ?? 0} people</small></span><span className={amountPaise >= 0 ? "paytm-positive" : "paytm-negative"}>{amountPaise >= 0 ? "+" : "−"}{formatPaise(Math.abs(amountPaise))}</span>
        </Link>) : <p className="home-section-empty">Your first group hangout starts here.</p>}
      </section>

      <section className="panel home-dashboard-card home-breakdown-card" aria-labelledby="home-breakdown-title">
        <div className="home-section-heading"><div><span className="home-card-kicker">Your activity</span><h2 id="home-breakdown-title">Where it went</h2></div><Link to="/money">Details <span aria-hidden="true">↗</span></Link></div>
        {summary.loading ? <Skeleton rows={2} /> : summary.error ? sectionError(summary.error) : categoryRows.length === 0 ? <p className="home-section-empty">No spending to break down yet.</p> : <div className="home-breakdown-content">
          <div className="home-donut" style={{ background: categoryGradient }} role="img" aria-label="Spending by category"><span><strong>{formatPaise(summary.data?.totalSpentPaise ?? 0)}</strong><small>total</small></span></div>
          <div className="home-category-legend">{categoryRows.slice(0, 4).map(([category, amount]) => <div className="home-category-row" key={category}><span className="category-dot" style={{ backgroundColor: categoryColors[category] }} /><span>{categoryName(category)}</span><strong>{formatPaise(amount)}</strong></div>)}</div>
        </div>}
      </section>

      {summary.data ? <section className="home-fun-grid" aria-label="Your monthly money mood">
        <article className="home-fun-card fun-budget-card">
          <span className="fun-card-kicker"><span className="fun-spark" aria-hidden="true">✦</span> Vibe check</span>
          <h2>The budget has thoughts</h2>
          <p>{budgetBanter}</p>
          <span className="fun-card-orbit" aria-hidden="true">01</span>
        </article>
        <article className="home-fun-card fun-category-card">
          <span className="fun-card-kicker"><span className="fun-spark" aria-hidden="true">↗</span> Gentle side-eye</span>
          <h2>Your spending plot twist</h2>
          <p>{categoryBanter}</p>
          <span className="fun-card-orbit" aria-hidden="true">02</span>
        </article>
      </section> : null}

      {survival.loading ? <section className="panel home-dashboard-card"><Skeleton rows={2} /></section> : survival.error ? <section className="panel home-dashboard-card">{sectionError(survival.error)}</section> : survival.data?.plan && survival.data.calculation ? <section className={`panel home-dashboard-card home-survival home-survival-${survival.data.calculation.status.toLowerCase()}`}>
        <span className="home-card-kicker">Survival</span>
        <strong className="home-dashboard-amount">{survival.data.calculation.safePerDayPaise === null
          ? "Allowance arrives today"
          : `You can spend ${formatPaise(survival.data.calculation.safePerDayPaise)} a day`}</strong>
      </section> : null}

      {smartBudget.loading ? <section className="panel home-dashboard-card"><Skeleton rows={1} /></section> : smartBudget.error ? <section className="panel home-dashboard-card">{sectionError(smartBudget.error)}</section> : smartBudget.data?.limitPaise !== null && smartBudget.data ? <section className={`panel home-smart-budget home-smart-budget-${smartBudget.data.status.toLowerCase()}`}>
        {smartBudget.data.dailyAllowancePaise === null
          ? <strong>No daily amount today.</strong>
          : <strong>{formatPaise(smartBudget.data.dailyAllowancePaise)} a day for the next {smartBudget.data.daysLeft} days.</strong>}
      </section> : null}

      {upcoming.loading ? <section className="panel home-dashboard-card"><Skeleton rows={2} /></section> : upcoming.error ? <section className="panel home-dashboard-card">{sectionError(upcoming.error)}</section> : upcoming.data && upcoming.data.items.length > 0 ? <section className="panel home-dashboard-card home-coming-up">
        <h2>Coming up</h2>
        {upcoming.data.items.slice(0, 3).map((bill) => <div className="home-bill-row" key={bill.id}>
          <strong>{bill.name}</strong><span>{formatPaise(bill.amountPaise)}</span>
          <small>{bill.daysUntilDue === 0 ? "Due today" : `Due in ${bill.daysUntilDue} ${bill.daysUntilDue === 1 ? "day" : "days"}`}</small>
        </div>)}
      </section> : null}

      {remindersLoading ? <section className="panel home-dashboard-card"><Skeleton rows={2} /></section> : <RemindersCard
        upcoming={upcoming.data}
        survival={survival.data}
        smartBudget={smartBudget.data}
        goals={goals.data ?? []}
        incomplete={remindersIncomplete}
      />}

      {splitTotal.loading ? <section className="panel home-dashboard-card"><Skeleton rows={1} /></section> : splitTotal.error ? <section className="panel home-dashboard-card">{sectionError(splitTotal.error)}</section> : <Link className="panel home-dashboard-card home-split-summary" to="/groups">
        <span className="home-card-kicker">Split with friends</span>
        <strong className={splitNetPaise < 0 ? "home-owe" : "home-get"}>
          {splitNetPaise < 0 ? "You owe " : "You get back "}{formatPaise(Math.abs(splitNetPaise))}
        </strong>
        <span className="home-card-arrow" aria-hidden="true">↗</span>
      </Link>}

      <nav className="home-quick-actions" aria-label="Quick actions">
        <Link to="/money" state={{ openAddExpense: true }}><span aria-hidden="true">＋</span><strong>Add spending</strong></Link>
        <Link to="/groups"><span aria-hidden="true">⇄</span><strong>Add expense</strong></Link>
        <Link to="/money/recurring"><span aria-hidden="true">↻</span><strong>Recurring</strong></Link>
        <Link to="/goals"><span aria-hidden="true">◎</span><strong>Goals</strong></Link>
        <Link to="/tools"><span aria-hidden="true">▦</span><strong>Tools</strong></Link>
      </nav>

      <section className="panel home-dashboard-card home-recent" aria-labelledby="home-recent-title">
        <div className="home-section-heading"><h2 id="home-recent-title">Recent</h2><Link to="/money">See all</Link></div>
        {recent.loading ? <Skeleton rows={3} /> : recent.error ? sectionError(recent.error) : recents.length === 0 ? <p className="home-section-empty">No personal spending this month yet.</p> : recents.slice(0, 5).map((expense) => <div className="home-recent-row" key={expense.id}>
          <div><strong>{expense.description || categoryName(expense.category)}</strong><small>{new Date(expense.spentOn).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</small></div>
          <strong>{formatPaise(expense.amountPaise)}</strong>
        </div>)}
      </section>

      <div className="home-module-grid">
        <Link className="module-card module-split" to="/groups">
          <span className="module-icon module-icon-split" aria-hidden="true"><i /><i /><i /></span>
          <span className="module-card-title">Split with friends</span>
          <span className="module-card-description">Share group bills and settle up together.</span>
          <span className="module-card-arrow" aria-hidden="true">↗</span>
        </Link>
        <Link className="module-card module-money" to="/money">
          <span className="module-icon module-icon-money" aria-hidden="true"><i /><i /></span>
          <span className="module-card-title">My Money</span>
          <span className="module-card-description">Track your own spending and monthly budget.</span>
          <span className="module-card-arrow" aria-hidden="true">↗</span>
        </Link>
      </div>
    </section>
  );
}

function ServiceGlyph({ kind }: { kind: string }) {
  const paths: Record<string, ReactNode> = {
    group: <><circle cx="9" cy="7.5" r="3.1" fill="currentColor" /><circle cx="17" cy="9" r="2.5" fill="currentColor" /><path d="M2.7 19.5c.3-4 2.4-6 6.3-6s6 2 6.3 6zM14.2 14c3.8-.8 6.3 1.1 6.9 5.5h-4.1c-.2-2.2-1.1-4-2.8-5.5z" fill="currentColor" /></>,
    equal: <><rect x="4" y="7" width="16" height="3.5" rx="1.75" fill="currentColor" /><rect x="4" y="13.5" width="16" height="3.5" rx="1.75" fill="currentColor" /></>,
    exact: <><rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor" /><rect x="7" y="7" width="10" height="1.7" rx=".8" fill="#E5F8FD" /><rect x="7" y="11" width="7" height="1.7" rx=".8" fill="#E5F8FD" /><rect x="7" y="15" width="10" height="1.7" rx=".8" fill="#E5F8FD" /></>,
    percent: <><circle cx="7" cy="7" r="3" fill="currentColor" /><circle cx="17" cy="17" r="3" fill="currentColor" /><path d="M5.3 18.7 18.7 5.3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></>,
    settle: <><path d="M3.5 7h15l-3-3h4.8v4.8l-2.8-2.8H3.5zM20.5 17h-15l3 3H3.7v-4.8l2.8 2.8h14z" fill="currentColor" /></>,
    pending: <><circle cx="12" cy="12" r="10" fill="currentColor" /><circle cx="12" cy="12" r="7.2" fill="#E5F8FD" /><path d="M11 7h2v5.3l3.3 2-1 1.7-4.3-2.7z" fill="currentColor" /></>,
    pay: <><rect x="3" y="5" width="18" height="14" rx="3" fill="currentColor" /><rect x="5" y="8" width="14" height="2.2" rx="1" fill="#8FE2F5" /><text x="8" y="16" fill="#FFFFFF" fontSize="7" fontWeight="800">₹</text></>,
    remind: <><path d="M12 3a9 9 0 0 0-7.6 13.8L3 21l4.3-1.4A9 9 0 1 0 12 3z" fill="currentColor" /><circle cx="8.2" cy="12" r="1.1" fill="#E5F8FD" /><circle cx="12" cy="12" r="1.1" fill="#E5F8FD" /><circle cx="15.8" cy="12" r="1.1" fill="#E5F8FD" /></>,
    add: <><rect x="10" y="3" width="4" height="18" rx="2" fill="currentColor" /><rect x="3" y="10" width="18" height="4" rx="2" fill="currentColor" /></>,
    book: <><rect x="4" y="3" width="16" height="18" rx="2" fill="currentColor" /><rect x="7" y="6" width="10" height="2.5" rx="1" fill="#E5F8FD" /><rect x="7" y="11" width="10" height="1.7" rx=".8" fill="#E5F8FD" /><rect x="7" y="15" width="7" height="1.7" rx=".8" fill="#E5F8FD" /></>,
    limit: <><rect x="4" y="13" width="4" height="7" rx="1" fill="currentColor" /><rect x="10" y="9" width="4" height="11" rx="1" fill="currentColor" /><rect x="16" y="4" width="4" height="16" rx="1" fill="currentColor" /><rect x="3" y="20" width="18" height="1.5" rx=".7" fill="currentColor" /></>,
    repeat: <><path d="M20 5v6h-6l2.2-2.2A6.5 6.5 0 0 0 5.5 11H3a9 9 0 0 1 15-4.1zM4 19v-6h6l-2.2 2.2A6.5 6.5 0 0 0 18.5 13H21a9 9 0 0 1-15 4.1z" fill="currentColor" /></>,
    goal: <><circle cx="12" cy="12" r="10" fill="currentColor" /><circle cx="12" cy="12" r="6.7" fill="#E5F8FD" /><circle cx="12" cy="12" r="3.5" fill="currentColor" /><circle cx="12" cy="12" r="1.2" fill="#E5F8FD" /></>,
    categories: <><rect x="3" y="3" width="8" height="8" rx="2" fill="currentColor" /><rect x="13" y="3" width="8" height="8" rx="2" fill="currentColor" /><rect x="3" y="13" width="8" height="8" rx="2" fill="currentColor" /><rect x="13" y="13" width="8" height="8" rx="2" fill="currentColor" /></>,
    calculator: <><rect x="5" y="2" width="14" height="20" rx="3" fill="currentColor" /><rect x="8" y="5" width="8" height="3" rx="1" fill="#8FE2F5" /><g fill="#FFFFFF"><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="16" r="1"/><circle cx="15" cy="16" r="1"/></g></>,
    gst: <><circle cx="7" cy="7" r="3.2" fill="currentColor" /><circle cx="17" cy="17" r="3.2" fill="currentColor" /><path d="M5 19 19 5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></>,
    emi: <><rect x="3" y="16" width="4" height="5" rx="1" fill="currentColor" /><rect x="10" y="11" width="4" height="10" rx="1" fill="currentColor" /><rect x="17" y="5" width="4" height="16" rx="1" fill="currentColor" /><path d="m4 13 6-5 4 2 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></>,
    tip: <><path d="m12 2.5 3 6.1 6.7 1-4.8 4.7L18 21l-6-3.2L6 21l1.1-6.7-4.8-4.7 6.7-1z" fill="currentColor" /></>,
    currency: <><path d="M3 7h15l-3-3h5v5l-2-2H3zM21 17H6l3 3H4v-5l2 2h15z" fill="currentColor" /><text x="9" y="15" fill="currentColor" fontSize="8" fontWeight="800">₹</text></>,
  };
  return <svg className="paytm-service-glyph" aria-hidden="true" viewBox="0 0 24 24">{paths[kind] ?? paths.group}</svg>;
}

interface ServiceItem {
  label: string;
  to: string;
  icon: string;
  badge?: string;
  badgeKind?: "soon" | "whatsapp";
  state?: { openAddExpense: boolean };
}

function ServiceTile({ item }: { item: ServiceItem }) {
  return <Link className="paytm-service-tile" to={item.to} state={item.state}>
    <span className="paytm-service-icon"><ServiceGlyph kind={item.icon} /></span>
    <span className="paytm-service-label">{item.label}</span>
    {item.badge ? <span className={`paytm-service-badge ${item.badgeKind === "soon" ? "is-soon" : "is-wa"}`}>{item.badge}</span> : null}
  </Link>;
}

function ServiceGroup({ title, items, extra = false }: { title: string; items: ServiceItem[]; extra?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const visibleItems = extra && !expanded ? items.slice(0, 4) : items;
  return <section className="paytm-service-group">
    <div className="paytm-service-heading"><h2>{title}</h2>{extra ? <button type="button" onClick={() => setExpanded((value) => !value)}>{expanded ? "Show less" : "View all"} <span aria-hidden="true">⌄</span></button> : null}</div>
    <div className="paytm-service-grid">{visibleItems.map((item) => <ServiceTile item={item} key={item.label} />)}</div>
  </section>;
}

function PaytmServiceHub() {
  const splitItems: ServiceItem[] = [
    { label: "New Group", to: "/groups#create-group", icon: "group" },
    { label: "Split Equal", to: "/split/equal", icon: "equal" },
    { label: "Exact Split", to: "/split/exact", icon: "exact" },
    { label: "% Split", to: "/split/percentage", icon: "percent" },
    { label: "Settle Up", to: "/split/settle", icon: "settle" },
    { label: "Pending", to: "/split/pending", icon: "pending" },
    { label: "UPI Pay", to: "/split/pay", icon: "pay" },
    { label: "Remind", to: "/split/remind", icon: "remind", badge: "WA", badgeKind: "whatsapp" },
  ];
  const moneyItems: ServiceItem[] = [
    { label: "Add Expense", to: "/money", icon: "add", state: { openAddExpense: true } },
    { label: "Passbook", to: "/money/view/passbook", icon: "book" },
    { label: "Daily Limit", to: "/money/view/daily-limit", icon: "limit" },
    { label: "Survival Mode", to: "/money/view/survival", icon: "repeat" },
    { label: "Recurring", to: "/money/recurring", icon: "repeat" },
    { label: "Savings Goal", to: "/goals", icon: "goal" },
    { label: "Categories", to: "/money/view/categories", icon: "categories" },
  ];
  const tools: ServiceItem[] = [
    { label: "Calculator", to: "/tools/calculator", icon: "calculator" },
    { label: "GST Calc", to: "/tools/gst", icon: "gst" },
    { label: "EMI Loan", to: "/tools/emi", icon: "emi" },
    { label: "Tip Splitter", to: "/tools/bill-split", icon: "tip" },
    { label: "Currency", to: "/tools/converter", icon: "currency" },
  ];
  return <section className="paytm-service-hub" aria-label="Services">
    <div className="paytm-hub-heading"><div><span className="home-card-kicker">Everything in one spot</span><h2>Quick services</h2></div><Link to="/tools">All tools <span aria-hidden="true">→</span></Link></div>
    <ServiceGroup title="Split & Settle" items={splitItems} />
    <ServiceGroup title="My Money & Student Tools" items={moneyItems} extra />
    <ServiceGroup title="Financial Calculators" items={tools} />
  </section>;
}
