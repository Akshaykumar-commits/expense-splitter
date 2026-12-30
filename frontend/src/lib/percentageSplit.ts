export interface PercentageAllocation {
  values: Record<string, string>;
  points: Record<string, number>;
  error: string | null;
}

function parsePercent(value: string): number | null {
  const match = /^(\d{1,3})(?:\.(\d{0,2}))?$/.exec(value.trim());
  if (!match || match[1] === undefined) return null;
  const points = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return points <= 10000 ? points : null;
}

function displayPercent(points: number): string {
  return (points / 100).toFixed(2).replace(/\.?0+$/, "");
}

/** Keep edited shares fixed and divide the rest among the other participants. */
export function allocatePercentages(ids: string[], overrides: Record<string, string>): PercentageAllocation {
  if (ids.length === 1 && ids[0] !== undefined) {
    return { values: { [ids[0]]: "100" }, points: { [ids[0]]: 10000 }, error: null };
  }
  const values: Record<string, string> = {};
  const points: Record<string, number> = {};
  const automatic: string[] = [];
  let assigned = 0;
  let invalid = false;
  for (const id of ids) {
    const edit = overrides[id];
    if (edit === undefined) {
      automatic.push(id);
    } else {
      values[id] = edit;
      const parsed = parsePercent(edit);
      if (parsed === null) invalid = true;
      else { points[id] = parsed; assigned += parsed; }
    }
  }
  if (invalid || assigned > 10000) {
    for (const id of automatic) values[id] = "";
    return { values, points, error: invalid ? "Enter percentages from 0 to 100 with up to two decimals." : "Edited shares exceed 100%." };
  }
  if (automatic.length === 0) {
    return { values, points, error: assigned === 10000 ? null : "Shares must add up to 100%. Set a share to Auto to distribute the remainder." };
  }
  const remainder = 10000 - assigned;
  const base = Math.floor(remainder / automatic.length);
  const extra = remainder % automatic.length;
  automatic.forEach((id, index) => {
    const share = base + (index < extra ? 1 : 0);
    points[id] = share;
    values[id] = displayPercent(share);
  });
  return { values, points, error: null };
}

/** Match the server's paise rounding when previewing percentage shares. */
export function percentageAmounts(totalPaise: number, ids: string[], points: Record<string, number>): Record<string, number> {
  const amounts: Record<string, number> = {};
  if (!Number.isSafeInteger(totalPaise) || totalPaise < 0 || ids.length === 0) return amounts;
  let allocated = 0n;
  let largest = ids[0]!;
  for (const id of ids) {
    const share = BigInt(totalPaise) * BigInt(points[id] ?? 0) / 10000n;
    amounts[id] = Number(share);
    allocated += share;
    if ((points[id] ?? 0) > (points[largest] ?? 0) ||
        ((points[id] ?? 0) === (points[largest] ?? 0) && id.localeCompare(largest) < 0)) largest = id;
  }
  amounts[largest] = (amounts[largest] ?? 0) + Number(BigInt(totalPaise) - allocated);
  return amounts;
}
