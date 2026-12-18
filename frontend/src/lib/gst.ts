export type GstMode = "add" | "remove";
export interface GstResult { basePaise: number; gstPaise: number; totalPaise: number }

/** Calculate GST components in integer paise for an integer whole-percent rate. */
export function calculateGst(amountPaise: number, ratePercent: number, mode: GstMode): GstResult {
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 0) throw new Error("Amount must be non-negative integer paise");
  if (!Number.isInteger(ratePercent) || ratePercent < 0 || ratePercent > 100) throw new Error("GST rate must be a whole percentage from 0 to 100");
  if (mode === "add") {
    const gstPaise = Number((BigInt(amountPaise) * BigInt(ratePercent) + 50n) / 100n);
    return { basePaise: amountPaise, gstPaise, totalPaise: amountPaise + gstPaise };
  }
  const denominator = BigInt(100 + ratePercent);
  const basePaise = Number((BigInt(amountPaise) * 100n + denominator / 2n) / denominator);
  return { basePaise, gstPaise: amountPaise - basePaise, totalPaise: amountPaise };
}
