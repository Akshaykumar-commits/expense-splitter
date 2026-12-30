import type { PersonalExpense } from "../api/types";

export interface UpiPaymentDetails {
  upiId: string;
  payeeName: string;
  amountPaise: number;
  note: string;
}

/** Build a UPI deep link using integer-paise formatting and URL-safe parameters. */
export function buildUpiLink(details: UpiPaymentDetails): string {
  if (!Number.isSafeInteger(details.amountPaise) || details.amountPaise <= 0) {
    throw new Error("UPI payment amount must be positive integer paise");
  }
  const absolute = BigInt(details.amountPaise);
  const amount = `${absolute / 100n}.${(absolute % 100n).toString().padStart(2, "0")}`;
  const params = new URLSearchParams({
    pa: details.upiId,
    pn: details.payeeName,
    am: amount,
    cu: "INR",
    tn: details.note,
  });
  return `upi://pay?${params.toString().replaceAll("+", "%20")}`;
}

/** Create the friendly WhatsApp reminder text for a group balance. */
export function buildWhatsAppMessage(name: string, amountRupees: string, groupName: string): string {
  return `Hi ${name}, you owe ₹${amountRupees} for ${groupName} on Expense Splitter. Please pay when you can.`;
}

/** Escape a CSV cell according to RFC 4180 quoting rules. */
export function escapeCsvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/** Build a CSV string from a header row and string rows. */
export function buildCsv(headers: string[], rows: string[][]): string {
  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
}

export type DateFilterPreset = "THIS_WEEK" | "THIS_MONTH" | "LAST_MONTH" | "CUSTOM";
export interface DateRange { from: string; to: string }

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Resolve a date filter to inclusive local YYYY-MM-DD bounds. */
export function getDateRange(
  preset: DateFilterPreset,
  now = new Date(),
  custom: DateRange = { from: "", to: "" },
): DateRange {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (preset === "CUSTOM") {
    if (!custom.from || !custom.to || custom.from > custom.to) throw new Error("Choose a valid date range");
    return custom;
  }
  if (preset === "THIS_WEEK") {
    const mondayOffset = (today.getDay() + 6) % 7;
    const from = new Date(today);
    from.setDate(today.getDate() - mondayOffset);
    return { from: dateKey(from), to: dateKey(today) };
  }
  if (preset === "LAST_MONTH") {
    const from = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const to = new Date(today.getFullYear(), today.getMonth(), 0);
    return { from: dateKey(from), to: dateKey(to) };
  }
  return { from: dateKey(new Date(today.getFullYear(), today.getMonth(), 1)), to: dateKey(today) };
}

/** Return all YYYY-MM month keys touched by an inclusive date range. */
export function monthsInRange(range: DateRange): string[] {
  if (!range.from || !range.to || range.from > range.to) throw new Error("Choose a valid date range");
  const [fromYear, fromMonth] = range.from.slice(0, 7).split("-").map(Number);
  const [toYear, toMonth] = range.to.slice(0, 7).split("-").map(Number);
  const months: string[] = [];
  let year = fromYear ?? 0;
  let month = fromMonth ?? 1;
  while (year < (toYear ?? 0) || (year === (toYear ?? 0) && month <= (toMonth ?? 0))) {
    months.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) { month = 1; year += 1; }
  }
  return months;
}

/** Filter records by a case-insensitive query from caller-selected fields. */
export function filterBySearch<T>(items: T[], query: string, textFor: (item: T) => string): T[] {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return items;
  return items.filter((item) => textFor(item).toLocaleLowerCase().includes(normalized));
}

/** Filter personal expenses by inclusive YYYY-MM-DD dates. */
export function filterPersonalExpensesByDate(expenses: PersonalExpense[], range: DateRange): PersonalExpense[] {
  return expenses.filter((expense) => {
    const date = expense.spentOn.slice(0, 10);
    return date >= range.from && date <= range.to;
  });
}

/** Download text as a file in the browser without sending it to a service. */
export function downloadTextFile(filename: string, content: string, mimeType = "text/csv;charset=utf-8"): void {
  const blob = new Blob([`\uFEFF${content}`], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
