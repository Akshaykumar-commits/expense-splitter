import { getInstallPrompt, isInstalledApp, requestInstall, subscribeToInstall } from "../lib/installApp";
import { ProfileAvatar } from "../components/ProfileAvatar";
import { prepareProfilePhoto } from "../lib/profilePhoto";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import type { User, PersonalExpense } from "../api/types";
import { api } from "../api/client";
import { Button } from "../components/Button";
import { ErrorMessage } from "../components/ErrorMessage";
import { Field } from "../components/Field";
import { useToast } from "../components/Toast";
import { buildCsv, downloadTextFile } from "../lib/phase2";
import { paiseToRupeesInput } from "../lib/money";
import { clearCurrentUserId } from "../api/client";
import { useNavigate } from "react-router-dom";

function monthKey(date: Date): string { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`; }
function monthKeys(from: Date, to: Date): string[] {
  const result: string[] = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
  const last = new Date(to.getFullYear(), to.getMonth(), 1);
  while (cursor <= last) {
    result.push(monthKey(cursor));
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return result;
}

async function fetchAllExpenses(user: User): Promise<PersonalExpense[]> {
  const months = monthKeys(new Date(user.createdAt), new Date());
  const all: PersonalExpense[] = [];
  for (const month of months) {
    let cursor: string | undefined;
    do {
      const page = await api.listPersonalExpenses(month, { limit: 100, ...(cursor ? { cursor } : {}) });
      all.push(...page.items);
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
  }
  return all;
}

function exportPersonalExpenses(expenses: PersonalExpense[]): void {
  const csv = buildCsv(["date", "description", "category", "amount"], expenses.map((expense) => [
    expense.spentOn.slice(0, 10), expense.description ?? "", expense.category, paiseToRupeesInput(expense.amountPaise),
  ]));
  downloadTextFile("my-personal-expenses.csv", csv);
}

export function AccountPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [upiId, setUpiId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const installPrompt = useSyncExternalStore(subscribeToInstall, getInstallPrompt, () => null);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [progress, setProgress] = useState("");

  useEffect(() => {
    let active = true;
    void api.getMe().then((me) => {
      if (!active) return;
      setUser(me); setName(me.name); setPhone(me.phone ?? ""); setUpiId(me.upiId ?? "");
    }).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Could not load account"));
    return () => { active = false; };
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(null);
    try {
      const updated = await api.updateMe({ name: name.trim(), phone: phone.trim() || null, upiId: upiId.trim() || null });
      setUser(updated); window.dispatchEvent(new CustomEvent("expense-profile-updated", { detail: updated })); showToast("Saved");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save account"); }
    finally { setBusy(false); }
  }

  async function savePhoto(file: File | null) {
    setBusy(true); setError(null);
    try {
      const profilePhoto = file ? await prepareProfilePhoto(file) : null;
      const updated = await api.updateMe({ profilePhoto });
      setUser(updated);
      window.dispatchEvent(new CustomEvent("expense-profile-updated", { detail: updated }));
      showToast(file ? "Profile photo saved" : "Profile photo removed");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save profile photo");
    } finally { setBusy(false); }
  }

  async function exportAll() {
    if (!user) return;
    setBusy(true); setError(null); setProgress("Finding your personal expenses…");
    try {
      const expenses = await fetchAllExpenses(user);
      exportPersonalExpenses(expenses);
      setProgress(""); showToast("CSV exported");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not export your data"); setProgress(""); }
    finally { setBusy(false); }
  }

  async function deleteAllPersonalSpending() {
    if (confirmText !== "DELETE" || !user) return;
    setBusy(true); setError(null);
    try {
      const expenses = await fetchAllExpenses(user);
      let done = 0;
      for (const expense of expenses) {
        setProgress(`Deleting personal spending: ${done + 1} of ${expenses.length}…`);
        await api.deletePersonalExpense(expense.id);
        done += 1;
      }
      setProgress(""); setConfirmText(""); showToast("Deleted");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not delete your spending"); setProgress(""); }
    finally { setBusy(false); }
  }

  async function installApp() {
    if (isInstalledApp()) { showToast("Expense Splitter is already installed."); return; }
    if (!installPrompt) { setShowInstallHelp(true); return; }
    try {
      const outcome = await requestInstall();
      if (outcome === "unavailable") setShowInstallHelp(true);
    } catch {
      setShowInstallHelp(true);
    }
  }

  return <section className="account-page">
    <p className="eyebrow">Your details, kept private</p><h1>Account</h1>
    {user ? <section className="panel account-profile-card"><div className="account-profile-summary"><ProfileAvatar className="account-avatar" name={user.name} photo={user.profilePhoto} /><span><strong>{user.name}</strong><small>{user.email}</small></span></div>
      <section className="profile-photo-editor">
        <h2>Profile photo</h2><p className="muted">Choose a JPG, PNG or WebP photo up to 8 MB. It will be cropped to a square.</p>
        <div className="profile-photo-actions">
          <label className="button button-secondary photo-picker">Choose photo<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => {
            const file = event.target.files?.[0]; if (file) void savePhoto(file); event.target.value = "";
          }} /></label>
          {user.profilePhoto ? <button className="button button-secondary" type="button" disabled={busy} onClick={() => void savePhoto(null)}>Remove photo</button> : null}
        </div>
      </section>
      <h2>Your details</h2><form className="form-grid" onSubmit={(event) => void saveProfile(event)}>
      <Field label="Name"><input className="input" required value={name} onChange={(event) => setName(event.target.value)} /></Field>
      <Field label="Email"><input className="input" value={user.email} readOnly /></Field>
      <Field label="Phone (optional)"><input className="input" value={phone} onChange={(event) => setPhone(event.target.value)} /></Field>
      <Field label="UPI ID (optional)"><input className="input" value={upiId} onChange={(event) => setUpiId(event.target.value)} placeholder="name@bank" /></Field>
      <p className="muted">To receive settlements, enter the UPI ID linked to your bank account in your UPI app.</p>
      <Button type="submit" disabled={busy}>Save details</Button>
    </form></section> : null}
    <ErrorMessage message={error} />
    <section className="panel account-action-panel"><h2>Install app</h2><p className="muted">Keep Expense Splitter close at hand on your phone.</p><Button variant="secondary" onClick={() => void installApp()}>Install app</Button>
      {showInstallHelp ? <div className="install-help"><p><strong>Android:</strong> open this page in Chrome, tap the menu, then choose “Install app” or “Add to Home screen”.</p><p><strong>iPhone:</strong> open this page in Safari, tap Share, then “Add to Home Screen”.</p></div> : null}
    </section>
    <section className="panel account-action-panel"><h2>Your data</h2><p className="muted">Download or remove your personal spending entries.</p><Button variant="secondary" disabled={busy || !user} onClick={() => void exportAll()}>Export all my data (CSV)</Button>
      <div className="delete-data-block"><h3>Delete my personal spending</h3><p className="muted">This permanently removes your personal expense entries. Your budgets stay in place.</p><Field label="Type DELETE to confirm"><input className="input" value={confirmText} onChange={(event) => setConfirmText(event.target.value)} autoComplete="off" /></Field><Button variant="danger" disabled={busy || confirmText !== "DELETE" || !user} onClick={() => void deleteAllPersonalSpending()}>Delete my personal spending</Button></div>
      {progress ? <p className="muted" role="status">{progress}</p> : null}
    </section>
    <section className="account-signout-area"><p>Finished for now?</p><Button variant="secondary" onClick={() => { clearCurrentUserId(); navigate("/login", { replace: true }); }}>Sign out</Button></section>
    <ErrorMessage message={error} />
  </section>;
}
