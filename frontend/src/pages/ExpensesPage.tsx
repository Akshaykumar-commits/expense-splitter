import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, getCurrentUserId } from "../api/client";
import type { Expense, Group } from "../api/types";
import { Button } from "../components/Button";
import { ErrorMessage } from "../components/ErrorMessage";
import { Skeleton } from "../components/Skeleton";
import { useToast } from "../components/Toast";
import { formatPaise } from "../lib/money";
import { paiseToRupeesInput } from "../lib/money";
import { buildCsv, downloadTextFile } from "../lib/phase2";

const PAGE_SIZE = 20;

export function ExpensesPage() {
  const { showToast } = useToast();
  const { groupId = "" } = useParams();
  const userId = getCurrentUserId();
  const [group, setGroup] = useState<Group | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const loadPage = useCallback(async (cursor?: string) => {
    if (!groupId) return;
    const page = await api.listExpenses(groupId, { limit: PAGE_SIZE, ...(cursor ? { cursor } : {}) });
    setExpenses((current) => cursor ? [...current, ...page.items] : page.items);
    setNextCursor(page.nextCursor);
  }, [groupId]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [nextGroup, page] = await Promise.all([
          api.getGroup(groupId),
          api.listExpenses(groupId, { limit: PAGE_SIZE }),
        ]);
        if (!active) return;
        setGroup(nextGroup);
        setExpenses(page.items);
        setNextCursor(page.nextCursor);
        setError(null);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load expenses");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [groupId]);

  const isAdmin = group?.members?.some((member) => member.userId === userId && member.role === "ADMIN") ?? false;
  const memberNames = useMemo(() => new Map(group?.members?.map((member) => [member.userId, member.user.name]) ?? []), [group]);

  async function loadMore() {
    if (!nextCursor) return;
    setLoadingMore(true);
    setError(null);
    try {
      await loadPage(nextCursor);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load more expenses");
    } finally {
      setLoadingMore(false);
    }
  }

  async function removeExpense(expense: Expense) {
    setDeletingId(expense.id);
    setError(null);
    try {
      await api.deleteExpense(groupId, expense.id);
      setExpenses((current) => current.filter((item) => item.id !== expense.id));
      showToast("Deleted");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete expense");
    } finally {
      setDeletingId(null);
    }
  }

  async function exportGroupExpenses() {
    setExporting(true);
    setError(null);
    try {
      const allExpenses = [...expenses];
      let cursor = nextCursor;
      while (cursor) {
        const page = await api.listExpenses(groupId, { limit: PAGE_SIZE, cursor });
        allExpenses.push(...page.items);
        cursor = page.nextCursor;
      }
      const csv = buildCsv(["date", "description", "paid by", "amount"], allExpenses.map((expense) => [new Date(expense.expenseDate).toISOString().slice(0, 10), expense.description, memberNames.get(expense.paidById) ?? "a group member", paiseToRupeesInput(expense.amountPaise)]));
      downloadTextFile(`${(group?.name ?? "group").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-expenses.csv`, csv);
      showToast("CSV exported");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not export group expenses");
    } finally { setExporting(false); }
  }

  if (loading) return <Skeleton rows={4} />;

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow"><Link to={`/groups/${groupId}`}>{group?.name ?? "Group"}</Link> /</p><h1>Expenses</h1></div>
        <div className="expense-page-actions"><Button variant="secondary" disabled={expenses.length === 0 || exporting} onClick={() => void exportGroupExpenses()}>{exporting ? "Exporting…" : "Export CSV"}</Button><Link className="button button-primary" to={`/groups/${groupId}/expenses/new`}>Add expense</Link></div>
      </div>
      <ErrorMessage message={error} />
      <section className="panel">
        {expenses.length === 0 ? <div className="empty-state"><p>No expenses yet. Add the first one.</p><Link className="button button-primary" to={`/groups/${groupId}/expenses/new`}>Add expense</Link></div> : (
          <div className="record-list">
            {expenses.map((expense) => {
              const canDelete = expense.createdById === userId || isAdmin;
              return <article className="record-row expense-row" key={expense.id}>
                <div>
                  <span className="person-name">{expense.description}</span>
                  <span className="person-sub">{new Date(expense.expenseDate).toLocaleDateString("en-IN")} · Paid by {memberNames.get(expense.paidById) ?? "a group member"}</span>
                </div>
                <div className="expense-actions">
                  <strong className="money">{formatPaise(expense.amountPaise)}</strong>
                  {canDelete ? <Button variant="danger" disabled={deletingId === expense.id} onClick={() => void removeExpense(expense)}>{deletingId === expense.id ? "Deleting…" : "Delete"}</Button> : null}
                </div>
              </article>;
            })}
          </div>
        )}
        {nextCursor ? <Button variant="secondary" className="button-wide" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? "Loading…" : "Load more"}</Button> : null}
      </section>
    </>
  );
}
