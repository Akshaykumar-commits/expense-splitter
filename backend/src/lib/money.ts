/** Assert that a numeric value is an integer. */
export function assertInteger(value: number): void {
  if (!Number.isSafeInteger(value)) {
    throw new Error("Value must be a safe integer");
  }
}

/** Convert rupees to paise, rounding half-up to the nearest paise. */
export function rupeesToPaise(value: string | number): number {
  let text: string;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Rupee amount must be finite");
    }
    text = value.toString();
  } else {
    text = value.trim();
  }

  const match = /^([+-]?)(\d+)(?:\.(\d*))?$/.exec(text);
  if (!match) {
    throw new Error("Rupee amount must be a valid decimal number");
  }

  const sign = match[1] === "-" ? -1n : 1n;
  const wholeText = match[2];
  const fractionText = match[3] ?? "";
  if (wholeText === undefined) throw new Error("Rupee amount is invalid");
  const whole = BigInt(wholeText);
  const fraction = BigInt((fractionText + "00").slice(0, 2));
  const roundsUp = (fractionText[2] ?? "0") >= "5";
  const paise = sign * (whole * 100n + fraction + (roundsUp ? 1n : 0n));
  const result = Number(paise);
  assertInteger(result);
  return result;
}

/** Format integer paise as a rupee string with Indian digit grouping. */
export function paiseToRupeesString(paise: number): string {
  assertInteger(paise);
  const sign = paise < 0 ? "-" : "";
  const absolute = BigInt(paise < 0 ? -paise : paise);
  const whole = (absolute / 100n).toString();
  const lastThree = whole.slice(-3);
  const leading = whole.slice(0, -3);
  const grouped = leading.length > 0
    ? `${leading.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${lastThree}`
    : lastThree;
  const fraction = (absolute % 100n).toString().padStart(2, "0");
  return `${sign}₹${grouped}.${fraction}`;
}
