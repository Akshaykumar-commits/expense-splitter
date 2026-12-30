import { UpiPayment } from "../components/UpiPayment";
import { DirectUpiPayment } from "../components/DirectUpiPayment";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api, getCurrentUserId } from "../api/client";
import type { Group, GroupBalances, Settlement } from "../api/types";
import { ErrorMessage } from "../components/ErrorMessage";
import { Loading } from "../components/Loading";
import { useToast } from "../components/Toast";
import { formatPaise } from "../lib/money";
import { buildWhatsAppMessage } from "../lib/phase2";

const services = {
  expense: { title: "Split an expense", description: "Choose a group, then select equal, exact or percentage shares." },
  equal: { title: "Split equally", description: "Divide a bill evenly among the people you select." },
  exact: { title: "Split by exact amount", description: "Enter a separate rupee amount for each person." },
  percentage: { title: "Split by percentage", description: "Assign percentages that add up to 100%." },
  settle: { title: "Settle up", description: "Review suggested transfers and record a payment." },
  pending: { title: "Pending settlements", description: "See payments waiting to be marked paid or confirmed." },
  pay: { title: "Pay with UPI", description: "Open a payment in your UPI app when the recipient has a UPI ID." },
  remind: { title: "Payment reminders", description: "Share a WhatsApp reminder with someone who owes you." },
} as const;

type Service = keyof typeof services;

export function SplitServicePage() {
  const { service = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const [groups, setGroups] = useState<Group[]>([]);
  const groupId = params.get("group") ?? (service === "pay" && groups.length === 1 ? groups[0]?.id ?? "" : "");
  const [group, setGroup] = useState<Group | null>(null);
  const [balances, setBalances] = useState<GroupBalances | null>(null);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [groupsLoading, setGroupsLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const { showToast } = useToast();
  const userId = getCurrentUserId();
  const validService = Object.prototype.hasOwnProperty.call(services, service) ? service as Service : null;
  const isSplit = validService === "expense" || validService === "equal" || validService === "exact" || validService === "percentage";

  useEffect(() => {
    let active = true;
    void api.listGroups().then((items) => { if (active) setGroups(items); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Could not load groups"); })
      .finally(() => { if (active) setGroupsLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setGroup(null);
    setBalances(null);
    setSettlements([]);
    if (!groupId || !validService || isSplit) {
      setDetailsLoading(false);
      return () => { active = false; };
    }
    setDetailsLoading(true);
    setError(null);
    void Promise.all([api.getGroup(groupId), api.getBalances(groupId), api.listSettlements(groupId)])
      .then(([nextGroup, nextBalances, nextSettlements]) => {
        if (active) { setGroup(nextGroup); setBalances(nextBalances); setSettlements(nextSettlements); }
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Could not load group details"); })
      .finally(() => { if (active) setDetailsLoading(false); });
    return () => { active = false; };
  }, [groupId, validService, isSplit, revision]);

  if (!validService) return <section className="panel"><h1>Service unavailable</h1><Link to="/home">Back to home</Link></section>;

  const names = new Map((group?.members ?? []).map((member) => [member.userId, member.user.name]));
  const name = (id: string) => names.get(id) ?? "Member";
  const selectedGroup = groups.find((item) => item.id === groupId);
  const transfers = (balances?.suggestedPayments ?? []).filter((payment) =>
    payment.fromUserId === userId || payment.toUserId === userId);
  const pending = settlements.filter((item) => item.status !== "CONFIRMED" && (item.fromUserId === userId || item.toUserId === userId));
  const incoming = transfers.filter((payment) => payment.toUserId === userId);
  const outgoing = transfers.filter((payment) => payment.fromUserId === userId);
  const paymentKey = (from: string, to: string) => `${from}:${to}`;
  const hasPending = (from: string, to: string) => settlements.some((item) =>
    item.fromUserId === from && item.toUserId === to && item.status === "PENDING");

  async function record(fromUserId: string, toUserId: string, amountPaise: number) {
    setRecording(paymentKey(fromUserId, toUserId));
    setError(null);
    try {
      await api.createSettlement(groupId, { fromUserId, toUserId, amountPaise });
      showToast("Settlement saved as pending");
      setRevision((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not record settlement");
    } finally { setRecording(null); }
  }

  return <section className="split-service-page">
    <div className="page-heading"><div><p className="eyebrow"><Link to="/home">Home</Link> / Split &amp; Settle</p>
      <h1>{services[validService].title}</h1><p className="muted">{services[validService].description}</p></div></div>
    {validService === "pay" ? <DirectUpiPayment /> : null}
    <section className="panel stack">
      {validService === "pay" ? <h2>Pay a group balance</h2> : null}
      <label className="field"><span className="field-label">Choose a group</span>
        <select className="select" value={groupId} disabled={groupsLoading} onChange={(event) => {
          setError(null);
          setParams(event.target.value ? { group: event.target.value } : {});
        }}>
          <option value="">{groupsLoading ? "Loading groups…" : "Select a group"}</option>
          {groups.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select>
      </label>
      {!groupsLoading && groups.length === 0 ? <p>No groups yet. <Link to="/groups#create-group">Create a group</Link> to continue.</p> : null}
      <ErrorMessage message={error} />
      {isSplit && selectedGroup ? <div className="split-service-action">
        <p>Start an expense in {selectedGroup.name}. Choose the split type in the expense form.</p>
        <Link className="button button-primary" to={`/groups/${encodeURIComponent(groupId)}/expenses/new?split=${validService === "expense" ? "equal" : validService}`}>Enter expense details</Link>
      </div> : null}
      {!isSplit && groupId ? detailsLoading ? <Loading label="Loading group details…" /> : group && balances ? <>
        <h2>{group.name}</h2>
        {validService === "settle" ? <>
          <h3>Suggested transfers</h3>
          {transfers.length === 0 ? <p>No transfers involving you are needed.</p> : transfers.map((payment) =>
            <div className="split-service-row" key={paymentKey(payment.fromUserId, payment.toUserId)}>
              <span>{name(payment.fromUserId)} pays {name(payment.toUserId)} <strong>{formatPaise(payment.amountPaise)}</strong></span>
              <button className="button button-secondary" type="button" disabled={Boolean(recording) || hasPending(payment.fromUserId, payment.toUserId)}
                onClick={() => void record(payment.fromUserId, payment.toUserId, payment.amountPaise)}>
                {hasPending(payment.fromUserId, payment.toUserId) ? "Already pending" : "Record as pending"}
              </button>
            </div>)}
          <Link to={`/groups/${groupId}/settlements`}>Manage settlements</Link>
        </> : null}
        {validService === "pending" ? <>
          <h3>Payments in progress</h3>
          {pending.length === 0 ? <p>No pending payments involving you in this group.</p> : pending.map((item) =>
            <div className="split-service-row" key={item.id}><span>{name(item.fromUserId)} pays {name(item.toUserId)} <strong>{formatPaise(item.amountPaise)}</strong></span><span className="badge">{item.status.toLowerCase()}</span></div>)}
          <Link className="button button-secondary" to={`/groups/${groupId}/settlements`}>Manage settlements</Link>
        </> : null}
        {validService === "remind" ? <>
          <h3>People who owe you</h3>
          {incoming.length === 0 ? <p>No suggested payments to you in this group.</p> : incoming.map((payment) =>
            <div className="split-service-row" key={payment.fromUserId}>
              <span>{name(payment.fromUserId)} owes you <strong>{formatPaise(payment.amountPaise)}</strong></span>
              <a className="button button-secondary" target="_blank" rel="noreferrer"
                href={`https://wa.me/?text=${encodeURIComponent(buildWhatsAppMessage(name(payment.fromUserId), formatPaise(payment.amountPaise).replace(/^₹\s?/, ""), group.name))}`}>Share on WhatsApp</a>
            </div>)}
          <small>Choose the recipient in WhatsApp before sending.</small>
        </> : null}
        {validService === "pay" ? <>
          <h3>Payments you can make</h3>
          {outgoing.length === 0 ? <p>You have no suggested payments in this group.</p> : outgoing.map((payment) => {
            const upiId = group.members?.find((member) => member.userId === payment.toUserId)?.user.upiId;
            return <div className="split-service-row" key={payment.toUserId}>
              <span>Pay {name(payment.toUserId)} <strong>{formatPaise(payment.amountPaise)}</strong></span>
              {upiId ? <UpiPayment details={{ upiId, payeeName: name(payment.toUserId), amountPaise: payment.amountPaise, note: `${group.name} settlement` }} /> : <span className="muted">Recipient has no UPI ID</span>}
            </div>;
          })}
          <Link to={`/groups/${groupId}/settlements`}>Manage settlements</Link>
        </> : null}
      </> : null : null}
    </section>
    <Link className="button button-secondary" to="/home">Back to home</Link>
  </section>;
}
