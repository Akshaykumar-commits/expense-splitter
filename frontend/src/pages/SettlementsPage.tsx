import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, getCurrentUserId } from "../api/client";
import type { Group, Settlement } from "../api/types";
import { Button } from "../components/Button";
import { ErrorMessage } from "../components/ErrorMessage";
import { Skeleton } from "../components/Skeleton";
import { useToast } from "../components/Toast";
import { formatPaise } from "../lib/money";
import { buildUpiLink } from "../lib/phase2";

export function SettlementsPage() {
  const { showToast } = useToast();
  const { groupId = "" } = useParams();
  const userId = getCurrentUserId();
  const [group, setGroup] = useState<Group | null>(null);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [nextGroup, nextSettlements] = await Promise.all([api.getGroup(groupId), api.listSettlements(groupId)]);
    setGroup(nextGroup);
    setSettlements(nextSettlements);
  }, [groupId]);

  useEffect(() => {
    let active = true;
    void load().then(() => {
      if (active) setError(null);
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Could not load settlements");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [load]);

  const memberNames = useMemo(() => new Map(group?.members?.map((member) => [member.userId, member.user.name]) ?? []), [group]);
  const isAdmin = group?.members?.some((member) => member.userId === userId && member.role === "ADMIN") ?? false;

  async function update(settlement: Settlement, status: "PAID" | "CONFIRMED") {
    setUpdatingId(settlement.id);
    setError(null);
    try {
      await api.updateSettlement(groupId, settlement.id, status);
      await load();
      showToast(status === "PAID" ? "Payment marked paid" : "Saved");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update settlement");
    } finally {
      setUpdatingId(null);
    }
  }

  if (loading) return <Skeleton rows={4} />;
  return (
    <>
      <div className="page-heading"><div><p className="eyebrow"><Link to={`/groups/${groupId}`}>{group?.name ?? "Group"}</Link> /</p><h1>Settlements</h1></div></div>
      <ErrorMessage message={error} />
      <section className="panel">
        {settlements.length === 0 ? <div className="empty-state"><p>No settlements yet. Check the group balances when it is time to settle up.</p><Link className="button button-primary" to={`/groups/${groupId}#balances`}>View balances</Link></div> : (
          <div className="record-list">
            {settlements.map((settlement) => {
              const canMarkPaid = settlement.status === "PENDING" && settlement.fromUserId === userId;
              const canConfirm = settlement.status === "PAID" && (settlement.toUserId === userId || isAdmin);
              return <article className="record-row settlement-row" key={settlement.id}>
                <div>
                  <span className="person-name">{memberNames.get(settlement.fromUserId) ?? "Member"} pays {memberNames.get(settlement.toUserId) ?? "Member"}</span>
                  <span className="person-sub">{new Date(settlement.createdAt).toLocaleDateString("en-IN")}{settlement.note ? ` · ${settlement.note}` : ""}</span>
                </div>
                <div className="settlement-actions">
                  <strong className="money">{formatPaise(settlement.amountPaise)}</strong>
                  <span className={`badge badge-${settlement.status.toLowerCase()}`}>{settlement.status.toLowerCase()}</span>
                  {canMarkPaid ? <Button disabled={updatingId === settlement.id} onClick={() => void update(settlement, "PAID")}>Mark paid</Button> : null}
                  {canConfirm ? <Button disabled={updatingId === settlement.id} onClick={() => void update(settlement, "CONFIRMED")}>Confirm</Button> : null}
                  {settlement.status === "PENDING" ? (() => {
                    const payee = group?.members?.find((member) => member.userId === settlement.toUserId)?.user;
                    const note = settlement.note ?? `${group?.name ?? "Group"} settlement`;
                    return payee?.upiId
                      ? <><a className="button button-primary" href={buildUpiLink({ upiId: payee.upiId, payeeName: payee.name, amountPaise: settlement.amountPaise, note })}>Pay with UPI</a><button className="text-button copy-upi" type="button" onClick={() => void navigator.clipboard.writeText(buildUpiLink({ upiId: payee.upiId!, payeeName: payee.name, amountPaise: settlement.amountPaise, note })).then(() => showToast("Copied"))}>Copy link</button></>
                      : <><button className="button button-secondary" type="button" disabled>Pay with UPI</button><Link className="add-upi-link" to="/account">Add UPI ID to pay</Link></>;
                  })() : null}
                </div>
              </article>;
            })}
          </div>
        )}
        <p className="payment-hint">Payment happens in your UPI app. Mark it paid here after paying.</p>
      </section>
    </>
  );
}
