import { useMemo, useState } from "react";
import { ToolInput, ToolPageShell } from "../components/ToolPageShell";
import { formatPaise, rupeesToPaise } from "../lib/money";
import { calculateEmi } from "../lib/emi";

export function EmiToolPage() {
  const [principal, setPrincipal] = useState("");
  const [rate, setRate] = useState("");
  const [months, setMonths] = useState("");
  const result = useMemo(() => {
    try { return principal && rate !== "" && months ? calculateEmi(rupeesToPaise(principal), Number(rate), Number(months)) : null; } catch { return null; }
  }, [principal, rate, months]);
  return <ToolPageShell title="EMI calculator"><div className="panel tool-form">
    <ToolInput label="Loan amount (₹)" type="number" min="0.01" step="0.01" value={principal} onChange={(event) => setPrincipal(event.target.value)} placeholder="100000" />
    <ToolInput label="Annual interest rate (%)" type="number" min="0" step="0.01" value={rate} onChange={(event) => setRate(event.target.value)} placeholder="10" />
    <ToolInput label="Tenure (months)" type="number" min="1" step="1" value={months} onChange={(event) => setMonths(event.target.value)} placeholder="12" />
  </div>{result ? <div className="panel tool-results"><Result label="Monthly EMI" amount={formatPaise(result.monthlyEmiPaise)} /><Result label="Total interest" amount={formatPaise(result.totalInterestPaise)} /><Result label="Total payable" amount={formatPaise(result.totalPayablePaise)} /></div> : null}</ToolPageShell>;
}
function Result({ label, amount }: { label: string; amount: string }) { return <div className="tool-result-row"><span>{label}</span><strong>{amount}</strong></div>; }
