import { useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../api/client";

export function ScanPayCard() {
  const [qrOpen, setQrOpen] = useState(false);
  const [qr, setQr] = useState<{ name: string; uri: string } | null>(null);
  const [message, setMessage] = useState("");

  async function showQr() {
    setQrOpen(true); setQr(null); setMessage("Loading your QR…");
    try {
      const user = await api.getMe();
      if (!user.upiId?.trim()) { setMessage("Add your UPI ID in Account to receive payments."); return; }
      const params = new URLSearchParams({ pa: user.upiId.trim(), pn: user.name, cu: "INR" });
      setQr({ name: user.name, uri: `upi://pay?${params.toString().replaceAll("+", "%20")}` });
      setMessage("");
    } catch { setMessage("Could not load your QR. Please try again."); }
  }

  return <section className="scan-pay-card" aria-label="Payment shortcuts">
    <Link className="scan-pay-art" to="/scan">
      <span className="scan-pay-caption"><small>PAYMENTS</small><strong>Scan &amp; Pay</strong><span>Scan a UPI QR to make a payment</span><b>Open scanner <i aria-hidden="true">↗</i></b></span>
      <svg className="scan-pay-illustration" viewBox="0 0 140 140" fill="none" aria-hidden="true">
        <rect x="13" y="13" width="114" height="114" rx="24" fill="#BDF4CE" fillOpacity=".12" />
        <path d="M48 31H35a4 4 0 0 0-4 4v13m61-17h13a4 4 0 0 1 4 4v13m-78 44v13a4 4 0 0 0 4 4h13m44 0h13a4 4 0 0 0 4-4V92" stroke="#BDF4CE" strokeWidth="4" strokeLinecap="round" />
        <g fill="#BDF4CE"><path d="M46 46h19v19H46zm5 5v9h9v-9zm24-5h19v19H75zm5 5v9h9v-9zM46 75h19v19H46zm5 5v9h9v-9z" fillRule="evenodd"/><path d="M75 75h9v9h-9zm14 0h5v9h-5zm-14 14h9v5h-9zm14-5h5v10h-5z"/></g>
      </svg>
    </Link>
    <div className="scan-pay-actions">
      <button type="button" onClick={() => void showQr()}><span aria-hidden="true">▦</span> Your QR</button>
      <Link to="/split/pay"><span aria-hidden="true">₹</span> Enter UPI ID</Link>
    </div>
    {qrOpen ? <div className="scan-qr-overlay" onClick={() => setQrOpen(false)}>
      <section className="scan-qr-dialog" role="dialog" aria-modal="true" aria-label="Your payment QR" onClick={(event) => event.stopPropagation()}>
        <button className="button button-secondary" type="button" onClick={() => setQrOpen(false)}>Close</button>
        <h2>Your payment QR</h2>
        {qr ? <><QRCodeSVG value={qr.uri} size={210} marginSize={4} title="Your UPI payment QR" /><strong>{qr.name}</strong></> : <p role="status">{message}</p>}
        {!qr && !message.startsWith("Loading") ? <Link to="/account" onClick={() => setQrOpen(false)}>Open Account</Link> : null}
      </section>
    </div> : null}
  </section>;
}
