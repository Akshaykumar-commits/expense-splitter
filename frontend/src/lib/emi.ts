export interface EmiResult { monthlyEmiPaise: number; totalInterestPaise: number; totalPayablePaise: number }

/** Calculate monthly EMI and totals, rounding monetary results to integer paise. */
export function calculateEmi(principalPaise: number, annualRatePercent: number, months: number): EmiResult {
  if (!Number.isSafeInteger(principalPaise) || principalPaise <= 0) throw new Error("Loan amount must be positive integer paise");
  if (!Number.isFinite(annualRatePercent) || annualRatePercent < 0 || annualRatePercent > 1000) throw new Error("Interest rate must be between 0 and 1000 percent");
  if (!Number.isSafeInteger(months) || months <= 0 || months > 1200) throw new Error("Tenure must be between 1 and 1200 months");
  const rate = annualRatePercent / 1200;
  const emi = rate === 0 ? principalPaise / months : principalPaise * rate * ((1 + rate) ** months) / (((1 + rate) ** months) - 1);
  const monthlyEmiPaise = Math.round(emi);
  const totalPayablePaise = monthlyEmiPaise * months;
  if (!Number.isSafeInteger(totalPayablePaise)) throw new Error("Calculated total is too large");
  return { monthlyEmiPaise, totalInterestPaise: totalPayablePaise - principalPaise, totalPayablePaise };
}
