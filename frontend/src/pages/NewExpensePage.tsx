import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, getCurrentUserId } from "../api/client";
import type { CreateExpensePayload, Group } from "../api/types";
import { Button } from "../components/Button";
import { ErrorMessage } from "../components/ErrorMessage";
import { Field } from "../components/Field";
import { Loading } from "../components/Loading";
import { useToast } from "../components/Toast";
import { rupeesToPaise } from "../lib/money";

type SplitType = "EQUAL" | "AMOUNT" | "PERCENTAGE";

function percentToBasisPoints(value: string): bigint {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match || match[1] === undefined) throw new Error("Enter percentages with up to 2 decimal places");
  return BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0");
}

export function NewExpensePage() {
  const { groupId = "" } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const currentUserId = getCurrentUserId() ?? "";
  const [group, setGroup] = useState<Group | null>(null);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [paidById, setPaidById] = useState(currentUserId);
  const [splitType, setSplitType] = useState<SplitType>("EQUAL");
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
        const basisPoints = participants.map((member) => ({
          userId: member.userId,
          basisPoints: percentToBasisPoints(percentageInputs[member.userId] ?? ""),
        }));
        if (basisPoints.some((share) => share.basisPoints > 10000n)) throw new Error("A participant's percentage cannot exceed 100");
        const totalBasisPoints = basisPoints.reduce((sum, share) => sum + share.basisPoints, 0n);
        if (totalBasisPoints !== 10000n) throw new Error("Percentages must add up to 100");
        payload = {
          ...base,
          splitType,
          participants: basisPoints.map(({ userId, basisPoints: points }) => ({ userId, percent: Number(points) / 100 })),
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
      <div className="page-heading"><div><p className="eyebrow"><Link to={`/groups/${groupId}`}>{group?.name ?? "Group"}</Link> /</p><h1>Add expense</h1></div></div>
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
          <div className="choice-list">
            {(group?.members ?? []).map((member) => {
              const isSelected = selected[member.userId] ?? false;
              return <label className="choice-row" key={member.userId}>
                <input type="checkbox" checked={isSelected} onChange={(event) => setSelected((current) => ({ ...current, [member.userId]: event.target.checked }))} />
                <span>{member.user.name}</span>
                {isSelected && splitType === "AMOUNT" ? <input className="input" type="text" inputMode="decimal" aria-label={`Share for ${member.user.name} in rupees`} placeholder="₹0.00" value={amountInputs[member.userId] ?? ""} onChange={(event) => setAmountInputs((current) => ({ ...current, [member.userId]: event.target.value }))} /> : null}
                {isSelected && splitType === "PERCENTAGE" ? <input className="input" type="text" inputMode="decimal" aria-label={`Percentage for ${member.user.name}`} placeholder="0%" value={percentageInputs[member.userId] ?? ""} onChange={(event) => setPercentageInputs((current) => ({ ...current, [member.userId]: event.target.value }))} /> : null}
              </label>;
            })}
          </div>
        </fieldset>
        <ErrorMessage message={error} />
        <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save expense"}</Button>
      </form>
    </>
  );
}
