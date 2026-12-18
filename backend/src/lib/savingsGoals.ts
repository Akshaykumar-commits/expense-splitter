const MILLISECONDS_PER_DAY = 86_400_000;

/** Return saved as a whole-number percentage, capped at the target. */
export function getSavingsProgressPercent(savedPaise: number, targetPaise: number): number {
  if (!Number.isSafeInteger(savedPaise) || savedPaise < 0) throw new Error("Saved amount must be non-negative integer paise");
  if (!Number.isSafeInteger(targetPaise) || targetPaise <= 0) throw new Error("Target must be positive integer paise");
  const percent = Number(BigInt(savedPaise) * 100n / BigInt(targetPaise));
  return Math.min(percent, 100);
}

/** Return the non-negative amount still needed to reach a target. */
export function getSavingsRemainingPaise(savedPaise: number, targetPaise: number): number {
  if (!Number.isSafeInteger(savedPaise) || savedPaise < 0) throw new Error("Saved amount must be non-negative integer paise");
  if (!Number.isSafeInteger(targetPaise) || targetPaise <= 0) throw new Error("Target must be positive integer paise");
  return Math.max(targetPaise - savedPaise, 0);
}

/** Return calendar days until a target date; today is zero and past dates clamp to zero. */
export function getSavingsDaysLeft(targetDate: Date, today: Date): number {
  if (!Number.isFinite(targetDate.getTime()) || !Number.isFinite(today.getTime())) throw new Error("Target date and today must be valid dates");
  const targetDay = Date.UTC(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
  const todayDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.max(0, Math.floor((targetDay - todayDay) / MILLISECONDS_PER_DAY));
}
