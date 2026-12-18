import { useMemo, useState } from "react";
import { ToolInput, ToolPageShell } from "../components/ToolPageShell";
import { formatPaise, rupeesToPaise } from "../lib/money";

export function ConverterToolPage() {
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState("1");
  const converted = useMemo(() => {
    try {
      if (!amount || !/^\d+(?:\.\d{1,2})?$/.test(rate)) return "";
      const sourcePaise = BigInt(rupeesToPaise(amount));
      const [whole, fraction = ""] = rate.split(".");
      const rateScale = BigInt(whole + fraction.padEnd(2, "0"));
      const destinationPaise = (sourcePaise * rateScale + 5000n) / 10000n;
      const value = Number(destinationPaise);
      return Number.isSafeInteger(value) ? formatPaise(value) : "";
    } catch { return ""; }
  }, [amount, rate]);
  return <ToolPageShell title="Currency converter"><div className="panel tool-form">
    <ToolInput label="Amount in INR (₹)" type="number" min="0" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" />
    <ToolInput label="Manual exchange rate" type="number" min="0" step="0.01" value={rate} onChange={(event) => setRate(event.target.value)} placeholder="1.00" />
    <ToolInput label="Converted amount" value={converted} readOnly placeholder="Enter an amount and rate" />
    <p className="converter-note">Rates are entered by you. This app does not fetch live rates.</p>
  </div></ToolPageShell>;
}
