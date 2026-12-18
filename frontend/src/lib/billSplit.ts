export interface BillSplitResult { tipPaise: number; totalPaise: number; sharesPaise: number[] }

/** Add the selected tip and divide integer paise evenly; early people get remainders. */
export function splitBill(totalPaise: number, people: number, tipPercent: number): BillSplitResult {
  if (!Number.isSafeInteger(totalPaise) || totalPaise < 0) throw new Error("Bill must be non-negative integer paise");
  if (!Number.isSafeInteger(people) || people < 1 || people > 1000) throw new Error("People must be between 1 and 1000");
  if (![0, 5, 10, 15, 18].includes(tipPercent)) throw new Error("Choose a supported tip percentage");
  const tipPaise = Number((BigInt(totalPaise) * BigInt(tipPercent) + 50n) / 100n);
  const total = totalPaise + tipPaise;
  if (!Number.isSafeInteger(total)) throw new Error("Calculated total is too large");
  const each = Math.floor(total / people);
  const remainder = total % people;
  return { tipPaise, totalPaise: total, sharesPaise: Array.from({ length: people }, (_, index) => each + (index < remainder ? 1 : 0)) };
}
