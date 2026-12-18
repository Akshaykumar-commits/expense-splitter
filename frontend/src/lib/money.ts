/** Parse a rupee input string into paise using decimal string arithmetic. */
export function rupeesToPaise(input: string): number {
  const value = input.trim();
  const match = /^([+-]?)(\d+)(?:\.(\d*))?$/.exec(value);
  if (!match || match[2] === undefined) throw new Error("Enter a valid rupee amount");

  const sign = match[1] === "-" ? -1n : 1n;
  const fraction = match[3] ?? "";
  const paiseFraction = BigInt((fraction + "00").slice(0, 2));
  const roundUp = (fraction[2] ?? "0") >= "5";
  const result = sign * (BigInt(match[2]) * 100n + paiseFraction + (roundUp ? 1n : 0n));
  const paise = Number(result);
  if (!Number.isSafeInteger(paise)) throw new Error("Amount is too large");
  return paise;
}

/** Convert paise to an editable rupee decimal string without floating-point arithmetic. */
export function paiseToRupeesInput(paise: number): string {
  if (!Number.isSafeInteger(paise)) throw new Error("Amount must be integer paise");
  const negative = paise < 0;
  const absolute = BigInt(negative ? -paise : paise);
  const value = `${absolute / 100n}.${(absolute % 100n).toString().padStart(2, "0")}`;
  return negative ? `-${value}` : value;
}

const rupeeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});

/** Format integer paise as INR without converting the amount to a float. */
export function formatPaise(paise: number): string {
  if (!Number.isSafeInteger(paise)) throw new Error("Amount must be integer paise");
  const absolute = BigInt(paise < 0 ? -paise : paise);
  const wholeRupees = absolute / 100n;
  const fraction = (absolute % 100n).toString().padStart(2, "0");
  const formatted = rupeeFormatter.formatToParts(wholeRupees)
    .map((part) => part.type === "fraction" ? { ...part, value: fraction } : part)
    .map((part) => part.value)
    .join("");
  return paise < 0 ? `-${formatted}` : formatted;
}
