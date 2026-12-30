import { useState, type FormEvent } from "react";
import { rupeesToPaise } from "../lib/money";
import type { UpiPaymentDetails } from "../lib/phase2";
import { UpiPayment } from "./UpiPayment";

export function DirectUpiPayment() {
  const [name, setName] = useState("");
  const [upiId, setUpiId] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [payment, setPayment] = useState<UpiPaymentDetails | null>(null);

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      if (!name.trim()) throw new Error("Enter the recipient’s name.");
      if (!/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(upiId.trim())) throw new Error("Enter a valid UPI ID, such as name@bank.");
      if (!/^\d+(\.\d{1,2})?$/.test(amount.trim())) throw new Error("Enter a valid rupee amount with up to two decimal places.");
      const amountPaise = rupeesToPaise(amount);
      if (amountPaise <= 0) throw new Error("Enter an amount greater than zero.");
      setPayment({ payeeName: name.trim(), upiId: upiId.trim(), amountPaise, note: "Expense payment" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check the payment details.");
    }
  }

  return <section className="panel stack">
    <h2>Pay someone directly</h2>
    <p className="muted">Enter their UPI ID and amount. No group is required.</p>
    {payment ? <>
      <p>Pay <strong>{payment.payeeName}</strong> at <strong>{payment.upiId}</strong> ₹{(payment.amountPaise / 100).toFixed(2)}.</p>
      <UpiPayment details={payment} />
      <button className="button button-secondary" type="button" onClick={() => setPayment(null)}>Edit details</button>
      <small>Confirm the recipient and amount in your UPI app before paying.</small>
    </> : <form className="form-grid" onSubmit={review}>
      <label className="field"><span className="field-label">Recipient name</span><input className="input" required value={name} onChange={(event) => setName(event.target.value)} placeholder="Name" /></label>
      <label className="field"><span className="field-label">Recipient UPI ID</span><input className="input" required value={upiId} onChange={(event) => setUpiId(event.target.value)} placeholder="name@bank" autoCapitalize="none" /></label>
      <label className="field"><span className="field-label">Amount in rupees</span><input className="input" required inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="100.00" /></label>
      {error ? <p className="error-message" role="alert">{error}</p> : null}
      <button className="button button-primary" type="submit">Review payment</button>
    </form>}
  </section>;
}
