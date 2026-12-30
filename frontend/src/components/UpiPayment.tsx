import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { buildUpiLink, type UpiPaymentDetails } from "../lib/phase2";

export function UpiPayment({ details }: { details: UpiPaymentDetails }) {
  const [copyMessage, setCopyMessage] = useState("");
  const upiId = details.upiId.trim();
  if (!/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(upiId)) {
    return <p className="payment-hint">Ask the recipient to update their UPI ID in Account.</p>;
  }
  const link = buildUpiLink({ ...details, upiId });
  async function copyId() {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopyMessage("UPI ID copied.");
    } catch {
      setCopyMessage("Copy the UPI ID shown above manually.");
    }
  }
  return <div className="upi-payment">
    <a className="button button-primary" href={link}>Pay with any UPI app</a>
    <details className="upi-help">
      <summary>Show QR or payment details</summary>
      <QRCodeSVG value={link} size={160} marginSize={4} title="UPI payment QR code" />
      <p>Open Google Pay, PhonePe, Paytm or another UPI app. Pay <strong>{details.payeeName}</strong> at <strong>{upiId}</strong> for <strong>₹{(details.amountPaise / 100).toFixed(2)}</strong>.</p>
      <button className="text-button" type="button" onClick={() => void copyId()}>Copy UPI ID</button>
      <span role="status">{copyMessage}</span>
      <p>On a computer, use your phone’s UPI app. Link your bank account inside that app if needed.</p>
    </details>
  </div>;
}
