import { useMemo, useState } from "react";
import { ToolInput, ToolPageShell } from "../components/ToolPageShell";
import { formatPaise, rupeesToPaise } from "../lib/money";
import { splitBill } from "../lib/billSplit";

export function BillSplitToolPage() {
  const [amount, setAmount] = useState("");
  const [people, setPeople] = useState("2");
  const [tip, setTip] = useState(0);
  const result = useMemo(() => { try { return amount ? splitBill(rupeesToPaise(amount), Number(people), tip) : null; } catch { return null; } }, [amount, people, tip]);
  return <ToolPageShell title="Bill splitter"><div className="panel tool-form">
    <ToolInput label="Total bill (₹)" type="number" min="0" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" />
    <ToolInput label="Number of people" type="number" min="1" step="1" value={people} onChange={(event) => setPeople(event.target.value)} />
    <p className="field-label">Add a tip</p><div className="tool-chips">{[0, 5, 10, 15, 18].map((value) => <button key={value} type="button" className={`tool-chip ${tip === value ? "selected" : ""}`} onClick={() => setTip(value)}>{value}%</button>)}</div>
  </div>{result ? <div className="panel tool-results"><div className="tool-result-row"><span>Tip</span><strong>{formatPaise(result.tipPaise)}</strong></div><div className="tool-result-row"><span>Total with tip</span><strong>{formatPaise(result.totalPaise)}</strong></div><h2>Each person's share</h2>{result.sharesPaise.map((share, index) => <div className="tool-result-row" key={index}><span>Person {index + 1}</span><strong>{formatPaise(share)}</strong></div>)}</div> : null}</ToolPageShell>;
}
