import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import jsQR from "jsqr";

interface PaymentCode { uri: string; payee: string; name: string; amount: string }

function readPaymentCode(raw: string): PaymentCode {
  const url = new URL(raw.trim());
  if (url.protocol.toLowerCase() !== "upi:" || url.hostname.toLowerCase() !== "pay") {
    throw new Error("This is not a UPI payment QR code.");
  }
  const payee = url.searchParams.get("pa")?.trim() ?? "";
  if (!/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(payee)) throw new Error("This QR has no valid UPI ID.");
  const currency = url.searchParams.get("cu");
  if (currency && currency.toUpperCase() !== "INR") throw new Error("Only INR payments are supported.");
  const amount = url.searchParams.get("am") ?? "";
  if (amount && (!/^\d+(\.\d{1,2})?$/.test(amount) || !Number.isFinite(Number(amount)) || Number(amount) <= 0)) {
    throw new Error("The QR contains an invalid amount.");
  }
  return { uri: raw.trim(), payee, name: url.searchParams.get("pn") || payee, amount };
}

export function ScanPaymentPage() {
  const video = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState<PaymentCode | null>(null);

  function accept(raw: string) {
    try { setCode(readPaymentCode(raw)); setError(""); setCamera(false); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Invalid payment QR."); setCamera(false); }
  }

  useEffect(() => {
    if (!camera) return;
    let cancelled = false;
    let stream: MediaStream | undefined;
    let frame = 0;
    let lastScan = 0;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const scan = (time: number) => {
      if (cancelled) return;
      const element = video.current;
      if (ctx && element && element.readyState >= 2 && element.videoWidth && time - lastScan > 180) {
        lastScan = time;
        canvas.width = element.videoWidth;
        canvas.height = element.videoHeight;
        ctx.drawImage(element, 0, 0);
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const result = jsQR(pixels.data, pixels.width, pixels.height);
        if (result) { accept(result.data); return; }
      }
      frame = requestAnimationFrame(scan);
    };
    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera access is unavailable in this browser.");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (cancelled) { stream.getTracks().forEach((track) => track.stop()); return; }
        if (video.current) { video.current.srcObject = stream; await video.current.play(); }
        frame = requestAnimationFrame(scan);
      } catch {
        if (!cancelled) { setError("Camera unavailable. Allow camera access in your browser or upload a QR image."); setCamera(false); }
      }
    })();
    return () => { cancelled = true; cancelAnimationFrame(frame); stream?.getTracks().forEach((track) => track.stop()); };
  }, [camera]);

  async function readImage(file: File) {
    setCamera(false); setError(""); setCode(null);
    try {
      const bitmap = await createImageBitmap(file);
      try {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("Could not read image.");
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const result = jsQR(pixels.data, pixels.width, pixels.height);
        if (!result) throw new Error("No QR code found in this image.");
        accept(result.data);
      } finally { bitmap.close(); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not read image."); }
  }

  return <section className="stack">
    <div className="page-heading"><div><p className="eyebrow"><Link to="/home">Home</Link> / Payments</p><h1>Scan to pay</h1><p className="muted">Scan a UPI QR code or choose an image.</p></div></div>
    <section className="panel stack">
      {code ? <>
        <h2>Review payment</h2>
        <p>Recipient <strong>{code.name}</strong></p><p>UPI ID <strong>{code.payee}</strong></p>
        <p>Amount <strong>{code.amount ? `₹${code.amount}` : "Enter in your UPI app"}</strong></p>
        <a className="button button-primary" href={code.uri}>Open UPI payment</a>
        <small>Verify the recipient and amount in your UPI app before paying.</small>
        <button className="button button-secondary" type="button" onClick={() => { setCode(null); setError(""); }}>Scan another</button>
      </> : <>
        {camera ? <><video ref={video} playsInline muted className="scan-video" /><button className="button button-secondary" type="button" onClick={() => setCamera(false)}>Stop camera</button></>
          : <button className="button button-primary" type="button" onClick={() => { setError(""); setCamera(true); }}>Open camera</button>}
        <label className="field"><span className="field-label">Upload QR image</span><input className="input" type="file" accept="image/*" onChange={(event) => {
          const file = event.target.files?.[0]; if (file) void readImage(file); event.target.value = "";
        }} /></label>
      </>}
      {error ? <p role="alert" className="error-message">{error}</p> : null}
    </section>
    <Link className="button button-secondary" to="/home">Back to home</Link>
  </section>;
}
