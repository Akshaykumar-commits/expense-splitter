import { useMemo, useState } from "react";
import { ToolInput, ToolPageShell } from "../components/ToolPageShell";
import { formatPaise, rupeesToPaise } from "../lib/money";
import { calculateGst, type GstMode } from "../lib/gst";

export function GstToolPage() {
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState(18);
  const [mode, setMode] = useState<GstMode>("add");
  const result = useMemo(() => {
    try { return amount ? calculateGst(rupeesToPaise(amount), rate, mode) : null; } catch { return null; }
  }, [amount, rate, mode]);
  return <ToolPageShell title="GST calculator">
    <div className="panel tool-form">
      <ToolInput label="Amount in rupees" type="number" min="0" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" />
      <p className="field-label">GST rate</p><div className="tool-chips">{[5, 12, 18, 28].map((item) => <button key={item} className={`tool-chip ${rate === item ? "selected" : ""}`} type="button" onClick={() => setRate(item)}>{item}%</button>)}</div>
      <div className="tool-chips tool-mode"><button className={`tool-chip ${mode === "add" ? "selected" : ""}`} onClick={() => setMode("add")} type="button">Add GST</button><button className={`tool-chip ${mode === "remove" ? "selected" : ""}`} onClick={() => setMode("remove")} type="button">Remove GST</button></div>
    </div>
    {result ? <div className="panel tool-results"><Result label="Base amount" amount={formatPaise(result.basePaise)} /><Result label="GST" amount={formatPaise(result.gstPaise)} /><Result label="Total" amount={formatPaise(result.totalPaise)} /></div> : null}
  </ToolPageShell>;
}
function Result({ label, amount }: { label: string; amount: string }) { return <div className="tool-result-row"><span>{label}</span><strong>{amount}</strong></div>; }
