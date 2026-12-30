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
      <svg className="scan-pay-waves" viewBox="0 0 360 170" preserveAspectRatio="none" aria-hidden="true">
        {Array.from({ length: 13 }, (_, index) => <path key={index} d={`M ${index * 9 - 70} -20 Q ${index * 5 + 5} 100 155 145 T 400 ${index * 10 + 20}`} />)}
      </svg>
      <span className="scan-pay-tile" aria-hidden="true"><span>SCAN</span><em>&amp; pay</em></span>
      <span className="scan-pay-caption"><strong>Scan &amp; Pay</strong><small>Open camera to scan a UPI QR</small></span>
      <span className="scan-pay-arrow" aria-hidden="true">→</span>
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
