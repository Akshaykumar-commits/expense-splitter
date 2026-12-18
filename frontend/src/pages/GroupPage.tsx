import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { api, getCurrentUserId } from "../api/client";
import type { Group, GroupBalances } from "../api/types";
import { Button } from "../components/Button";
import { ErrorMessage } from "../components/ErrorMessage";
import { Field } from "../components/Field";
import { Loading } from "../components/Loading";
import { Skeleton } from "../components/Skeleton";
import { useToast } from "../components/Toast";
import { formatPaise } from "../lib/money";
import { buildUpiLink, buildWhatsAppMessage } from "../lib/phase2";

function suggestionKey(fromUserId: string, toUserId: string): string {
  return `${fromUserId}:${toUserId}`;
}

function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
}

export function GroupPage() {
  const { showToast } = useToast();
  const { groupId = "" } = useParams();
  const currentUserId = getCurrentUserId();
  const [group, setGroup] = useState<Group | null>(null);
  const [balances, setBalances] = useState<GroupBalances | null>(null);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [recorded, setRecorded] = useState<string[]>([]);

  const load = useCallback(async () => {
    if (!groupId) return;
    setLoading(true);
    try {
      const [nextGroup, nextBalances] = await Promise.all([api.getGroup(groupId), api.getBalances(groupId)]);
      setGroup(nextGroup);
      setBalances(nextBalances);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load group");
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => { void load(); }, [load]);

  const members = group?.members ?? [];
  const membersById = useMemo(() => new Map(members.map((member) => [member.userId, member.user.name])), [members]);
  const currentMembership = members.find((member) => member.userId === currentUserId);
  const isAdmin = currentMembership?.role === "ADMIN";

  async function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      await api.addMember(groupId, email.trim());
      setEmail("");
      setNotice("Member added to the group.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add member");
    } finally {
      setSaving(false);
    }
  }

  async function recordPayment(fromUserId: string, toUserId: string, amountPaise: number) {
    setError(null);
    setNotice(null);
    try {
      await api.createSettlement(groupId, { fromUserId, toUserId, amountPaise });
      setRecorded((items) => [...items, suggestionKey(fromUserId, toUserId)]);
      setNotice("Payment recorded as pending.");
      showToast("Saved");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not record payment");
    }
  }

  if (loading) return <Skeleton rows={5} />;
  if (!group) return <><ErrorMessage message={error ?? "Group not found"} /><Link to="/groups">Back to groups</Link></>;

  return (
    <>
      <div className="page-heading group-hero">
        <div>
          <p className="eyebrow"><Link to="/groups">Groups</Link> /</p>
          <h1>{group.name}</h1>
          {group.description ? <p className="muted">{group.description}</p> : null}
          <div className="avatar-stack" aria-label={`${members.length} group members`}>
            {members.map((member) => <span className="avatar" key={member.id} title={member.user.name}>{initials(member.user.name)}</span>)}
          </div>
        </div>
        <span className="badge">{group.currency}</span>
      </div>
      <ErrorMessage message={error} />
      {notice ? <p className="success-message" role="status">{notice}</p> : null}
      <div className="toolbar">
        <Link className="button button-secondary" to={`/groups/${groupId}/expenses/new`}>Add expense</Link>
        <Link className="button button-secondary" to={`/groups/${groupId}/expenses`}>Expenses</Link>
        <Link className="button button-secondary" to={`/groups/${groupId}/settlements`}>Settlements</Link>
      </div>

      <div className="group-dashboard">
      <div className="group-column group-column-balances">
      <section className="panel" id="balances">
        <div className="section-title"><h2>Balances</h2><button className="text-button" type="button" onClick={() => void load()}>Refresh</button></div>
        {balances ? <div className="record-list">
          {members.map((member) => {
            const amount = balances.balances[member.userId] ?? 0;
            const positive = amount > 0;
            const negative = amount < 0;
            return (
              <div className="member-row balance-row" key={member.userId}>
                <div className="balance-person"><span className="avatar avatar-small">{initials(member.user.name)}</span><span className="person-name">{member.user.name}</span></div>
                <div className="balance-person-actions"><strong className={`balance-value ${positive ? "positive" : negative ? "negative" : ""}`}>
                  {positive ? "gets back " : negative ? "owes " : "settled up "}{positive || negative ? formatPaise(Math.abs(amount)) : ""}
                </strong>{negative && (balances.balances[currentUserId ?? ""] ?? 0) > 0 ? <a className="button button-secondary reminder-button" href={`https://wa.me/?text=${encodeURIComponent(buildWhatsAppMessage(member.user.name, formatPaise(Math.abs(amount)).replace(/^₹\s?/, ""), group.name))}`} target="_blank" rel="noreferrer">Remind</a> : null}</div>
              </div>
            );
          })}
        </div> : <Loading />}
      </section>

      <section className="panel">
        <h2>Suggested payments</h2>
        {!balances || balances.suggestedPayments.length === 0 ? <p className="muted">Everyone is settled up.</p> : (
          <div className="record-list">
            {balances.suggestedPayments.map((payment) => {
              const key = suggestionKey(payment.fromUserId, payment.toUserId);
              const wasRecorded = recorded.includes(key);
              return <div className="suggestion" key={key}>
                <span><strong>{membersById.get(payment.fromUserId) ?? "Member"}</strong> pays <strong>{membersById.get(payment.toUserId) ?? "Member"}</strong> <span className="money">{formatPaise(payment.amountPaise)}</span></span>
                <div className="payment-actions"><Button variant="secondary" disabled={wasRecorded} onClick={() => void recordPayment(payment.fromUserId, payment.toUserId, payment.amountPaise)}>{wasRecorded ? "Recorded" : "Record payment"}</Button>{(() => {
                  const payee = members.find((member) => member.userId === payment.toUserId)?.user;
                  const noteText = `${group.name} settlement`;
                  return payee?.upiId
                    ? <><a className="button button-primary" href={buildUpiLink({ upiId: payee.upiId, payeeName: payee.name, amountPaise: payment.amountPaise, note: noteText })}>Pay with UPI</a><button className="text-button copy-upi" type="button" onClick={() => void navigator.clipboard.writeText(buildUpiLink({ upiId: payee.upiId!, payeeName: payee.name, amountPaise: payment.amountPaise, note: noteText })).then(() => showToast("Copied"))}>Copy link</button></>
                    : <><button className="button button-secondary" type="button" disabled>Pay with UPI</button><Link className="add-upi-link" to="/account">Add UPI ID to pay</Link></>;
                })()}</div>
              </div>;
            })}
          </div>
        )}
        <p className="payment-hint">Payment happens in your UPI app. Mark it paid here after paying.</p>
      </section>
      </div>

      <div className="group-column group-column-details">
      <section className="panel expenses-teaser">
        <div className="section-title"><h2>Expenses</h2><Link to={`/groups/${groupId}/expenses`}>View all</Link></div>
        <p className="muted">See what the group has paid for, or add a shared expense.</p>
        <div className="expense-teaser-actions">
          <Link className="button button-secondary" to={`/groups/${groupId}/expenses`}>See expenses</Link>
          <Link className="button button-primary" to={`/groups/${groupId}/expenses/new`}>Add expense</Link>
        </div>
      </section>

      <section className="panel">
        <div className="section-title"><h2>Members</h2><span className="badge">{members.length}</span></div>
        <div className="member-list">
          {members.map((member) => <div className="member-row" key={member.id}>
            <div><span className="person-name">{member.user.name}</span><span className="person-sub">{member.user.email}</span></div>
            <span className={`badge ${member.role === "ADMIN" ? "badge-admin" : ""}`}>{member.role.toLowerCase()}</span>
          </div>)}
        </div>
        {isAdmin ? <form className="inline-form add-member-form" onSubmit={addMember}>
          <Field label="Add member by email"><input className="input" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></Field>
          <Button type="submit" disabled={saving}>{saving ? "Adding…" : "Add member"}</Button>
        </form> : null}
      </section>
      </div>
      </div>
      <Link className="floating-add" to={`/groups/${groupId}/expenses/new`} aria-label="Add expense">＋</Link>
    </>
  );
}
