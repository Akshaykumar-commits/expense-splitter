import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api, setCurrentUserId } from "../api/client";
import { Button } from "../components/Button";
import { ErrorMessage } from "../components/ErrorMessage";
import { Field } from "../components/Field";

type LoginMode = "signin" | "create";

export function LoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<LoginMode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [upiId, setUpiId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (mode === "create") {
        const user = await api.createUser({
          name,
          email,
          ...(phone.trim() ? { phone: phone.trim() } : {}),
          ...(upiId.trim() ? { upiId: upiId.trim() } : {}),
        });
        setCurrentUserId(user.id);
      } else {
        const user = await api.lookupUser(email.trim());
        setCurrentUserId(user.id);
      }
      navigate(localStorage.getItem("expense-splitter-welcome-seen") ? "/home" : "/welcome", { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not continue");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="narrow">
      <section className="auth-card">
        <div className="auth-mark" aria-hidden="true"><img src="/splitter-brand-v3.svg" alt="" /></div>
        <h1>Expense Splitter</h1>
        <p className="auth-subtitle">Keep shared spending clear and settled.</p>
        <div className="mode-switch" role="tablist" aria-label="Account options">
          <button type="button" role="tab" aria-selected={mode === "signin"} className={mode === "signin" ? "active" : ""} onClick={() => setMode("signin")}>Sign in</button>
          <button type="button" role="tab" aria-selected={mode === "create"} className={mode === "create" ? "active" : ""} onClick={() => setMode("create")}>Create account</button>
        </div>
        <form onSubmit={submit}>
          {mode === "create" ? (
            <>
              <Field label="Name">
                <input className="input" autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} />
              </Field>
              <Field label="Phone (optional)">
                <input className="input" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
              </Field>
              <Field label="UPI ID (optional)">
                <input className="input" value={upiId} onChange={(event) => setUpiId(event.target.value)} />
              </Field>
            </>
          ) : null}
          <Field label="Email">
            <input className="input" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </Field>
          <ErrorMessage message={error} />
          <Button className="button-wide" type="submit" disabled={saving}>
            {saving ? "Please wait…" : mode === "create" ? "Create account" : "Continue with email"}
          </Button>
        </form>
        <p className="field-hint">MVP sign-in finds your account by email. Authentication will be added later.</p>
      </section>
    </main>
  );
}
