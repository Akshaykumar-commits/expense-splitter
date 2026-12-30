import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, getCurrentUserId } from "../api/client";
import type { CreateExpensePayload, Group } from "../api/types";
import { Button } from "../components/Button";
import { ErrorMessage } from "../components/ErrorMessage";
import { Field } from "../components/Field";
import { Loading } from "../components/Loading";
import { useToast } from "../components/Toast";
import { formatPaise, rupeesToPaise } from "../lib/money";
import { allocatePercentages, percentageAmounts } from "../lib/percentageSplit";

type SplitType = "EQUAL" | "AMOUNT" | "PERCENTAGE";

export function NewExpensePage() {
  const { groupId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const currentUserId = getCurrentUserId() ?? "";
  const [group, setGroup] = useState<Group | null>(null);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [paidById, setPaidById] = useState(currentUserId);
  const [splitType, setSplitType] = useState<SplitType>(() => {
    const split = searchParams.get("split");
    return split === "exact" ? "AMOUNT" : split === "percentage" ? "PERCENTAGE" : "EQUAL";
  });
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [amountInputs, setAmountInputs] = useState<Record<string, string>>({});
  const [percentageInputs, setPercentageInputs] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const nextGroup = await api.getGroup(groupId);
      setGroup(nextGroup);
      setSelected(Object.fromEntries((nextGroup.members ?? []).map((member) => [member.userId, true])));
      if (!(nextGroup.members ?? []).some((member) => member.userId === currentUserId)) {
        setPaidById(nextGroup.members?.[0]?.userId ?? "");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load group members");
    } finally {
      setLoading(false);
    }
  }, [currentUserId, groupId]);

  useEffect(() => { void load(); }, [load]);

  const participants = (group?.members ?? []).filter((member) => selected[member.userId]);
  const participantIds = participants.map((member) => member.userId);
  const percentageAllocation = allocatePercentages(participantIds, percentageInputs);
  let totalPaise: number | null = null;
  try { if (amount) totalPaise = rupeesToPaise(amount); } catch { /* Input is still being entered. */ }
  const orderedIds = participants.map((member) => member.userId).sort((a, b) => a.localeCompare(b));
  const equalShare = (userId: string) => {
    if (totalPaise === null || totalPaise <= 0 || orderedIds.length === 0) return null;
    return Math.floor(totalPaise / orderedIds.length) + (orderedIds.indexOf(userId) < totalPaise % orderedIds.length ? 1 : 0);
  };
  let allocationSummary: string | null = null;
  try {
    if (splitType === "AMOUNT" && totalPaise !== null && totalPaise > 0) {
      const allocated = participants.reduce((sum, member) => sum + (amountInputs[member.userId]?.trim() ? rupeesToPaise(amountInputs[member.userId]!) : 0), 0);
      if (Number.isSafeInteger(allocated)) {
        const remaining = totalPaise - allocated;
        allocationSummary = `${formatPaise(allocated)} assigned · ${formatPaise(Math.abs(remaining))} ${remaining < 0 ? "over total" : "left to assign"}`;
      }
    } else if (splitType === "PERCENTAGE" && participantIds.length > 0) {
      allocationSummary = percentageAllocation.error ?? "100% allocated";
    }
  } catch { /* Wait for valid input before showing the allocation total. */ }
  const percentagePreview = splitType === "PERCENTAGE" && totalPaise !== null && totalPaise > 0 && !percentageAllocation.error
    ? percentageAmounts(totalPaise, participantIds, percentageAllocation.points) : {};
  function useAutomaticShare(userId: string) {
    setPercentageInputs((current) => {
      const next = { ...current };
      delete next[userId];
      return next;
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (!group || participants.length === 0) throw new Error("Select at least one participant");
      const amountPaise = rupeesToPaise(amount);
      if (amountPaise <= 0) throw new Error("Expense amount must be greater than zero");
      const base = {
        description: description.trim(),
        amountPaise,
        paidById,
        expenseDate: new Date(`${expenseDate}T00:00:00.000Z`).toISOString(),
      };
      let payload: CreateExpensePayload;
      if (splitType === "EQUAL") {
        payload = { ...base, splitType, participants: participants.map((member) => member.userId) };
      } else if (splitType === "AMOUNT") {
        const shares = participants.map((member) => ({
          userId: member.userId,
          sharePaise: rupeesToPaise(amountInputs[member.userId] ?? ""),
        }));
        if (shares.some((share) => share.sharePaise < 0)) throw new Error("Shares cannot be negative");
        const shareTotal = shares.reduce((sum, share) => sum + BigInt(share.sharePaise), 0n);
        if (shareTotal !== BigInt(amountPaise)) throw new Error("Exact shares must add up to the expense total");
        payload = { ...base, splitType, participants: shares };
      } else {
        if (percentageAllocation.error) throw new Error(percentageAllocation.error);
        payload = {
          ...base,
          splitType,
          participants: participantIds.map((userId) => ({ userId, percent: (percentageAllocation.points[userId] ?? 0) / 100 })),
        };
      }
      await api.createExpense(groupId, payload);
      showToast("Saved");
      navigate(`/groups/${groupId}/expenses`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create expense");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Loading label="Loading group members…" />;

  return (
    <>
      <div className="page-heading"><div><p className="eyebrow"><Link to={`/groups/${groupId}`}>{group?.name ?? "Group"}</Link> /</p><h1>{splitType === "EQUAL" ? "Split equally" : splitType === "AMOUNT" ? "Split by exact amounts" : "Split by percentage"}</h1></div></div>
      <form className="panel stack" onSubmit={submit}>
        <Field label="Description"><input className="input" required maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
        <div className="form-grid two-columns">
          <Field label="Amount (₹)" hint="Entered rupees are converted to integer paise.">
            <input className="input" type="text" inputMode="decimal" required value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" />
          </Field>
          <Field label="Date"><input className="input" type="date" required value={expenseDate} onChange={(event) => setExpenseDate(event.target.value)} /></Field>
          <Field label="Paid by">
            <select className="select" value={paidById} onChange={(event) => setPaidById(event.target.value)} required>
              {(group?.members ?? []).map((member) => <option key={member.userId} value={member.userId}>{member.user.name}</option>)}
            </select>
          </Field>
          <div className="field"><span className="field-label">Split type</span>
            <div className="split-options">
              {(["EQUAL", "AMOUNT", "PERCENTAGE"] as const).map((type) => <label className="split-option" key={type}>
                <input type="radio" name="splitType" checked={splitType === type} onChange={() => setSplitType(type)} />
                {type === "EQUAL" ? "Equal" : type === "AMOUNT" ? "Exact amounts" : "Percentage"}
              </label>)}
            </div>
          </div>
        </div>
        <fieldset className="participant-fieldset">
          <legend>Participants</legend>
          <p className="muted">{splitType === "EQUAL" ? "The total is divided equally among selected people." : splitType === "AMOUNT" ? "Enter each person's share in rupees. The shares must add up to the total." : participants.length === 1 ? "The only selected person covers 100% of the bill." : "Shares start equal. Edit anyone's percentage and the remaining percentage is divided equally among people set to Auto."}</p>
          {splitType === "PERCENTAGE" && participants.length > 1 && Object.keys(percentageInputs).length > 0 ? <button className="text-button reset-shares" type="button" onClick={() => setPercentageInputs({})}>Reset all to equal</button> : null}
          <div className="choice-list">
            {(group?.members ?? []).map((member) => {
              const isSelected = selected[member.userId] ?? false;
              const manual = participants.length > 1 && percentageInputs[member.userId] !== undefined;
              return <div className="choice-row" key={member.userId}>
                <label className="participant-choice">
                  <input type="checkbox" checked={isSelected} onChange={(event) => {
                    setSelected((current) => ({ ...current, [member.userId]: event.target.checked }));
                    if (!event.target.checked) {
                      if (participants.length === 2) setPercentageInputs({});
                      else useAutomaticShare(member.userId);
                    }
                  }} />
                  <span>{member.user.name}</span>
                </label>
                {isSelected && splitType === "EQUAL" && equalShare(member.userId) !== null ? <strong className="money">{formatPaise(equalShare(member.userId)!)}</strong> : null}
                {isSelected && splitType === "AMOUNT" ? <input className="input" type="text" inputMode="decimal" aria-label={`Share for ${member.user.name} in rupees`} placeholder="₹0.00" value={amountInputs[member.userId] ?? ""} onChange={(event) => setAmountInputs((current) => ({ ...current, [member.userId]: event.target.value }))} /> : null}
                {isSelected && splitType === "PERCENTAGE" ? <div className="percentage-share">
                  <div className="percentage-control">
                    <input className="input" type="text" inputMode="decimal" aria-label={`Percentage for ${member.user.name}`}
                      placeholder="0" value={percentageAllocation.values[member.userId] ?? ""} readOnly={participants.length === 1}
                      onFocus={(event) => event.currentTarget.select()}
                      onChange={(event) => setPercentageInputs((current) => ({ ...current, [member.userId]: event.target.value }))}
                      onBlur={(event) => { if (!event.target.value.trim()) useAutomaticShare(member.userId); }} />
                    <span aria-hidden="true">%</span>
                  </div>
                  <div className="percentage-meta">
                    {manual ? <button className="text-button" type="button" aria-label={`Set ${member.user.name} to automatic share`} onClick={() => useAutomaticShare(member.userId)}>Use Auto</button> : <small>Auto</small>}
                    {percentagePreview[member.userId] !== undefined ? <strong>{formatPaise(percentagePreview[member.userId]!)}</strong> : null}
                  </div>
                </div> : null}
              </div>;
            })}
          </div>
          {allocationSummary ? <p className="allocation-summary" role="status">{allocationSummary}</p> : null}
        </fieldset>
        <ErrorMessage message={error} />
        <Button type="submit" disabled={saving || (splitType === "PERCENTAGE" && Boolean(percentageAllocation.error))}>{saving ? "Saving…" : "Save expense"}</Button>
      </form>
    </>
  );
}
