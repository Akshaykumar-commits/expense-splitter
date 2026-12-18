import { describe, expect, it } from "vitest";
import { calculateGst } from "./gst";

describe("GST calculator", () => {
  it("removes GST with rounding to paise", () => {
    expect(calculateGst(100000, 18, "remove")).toEqual({ basePaise: 84746, gstPaise: 15254, totalPaise: 100000 });
  });
  it("adds GST without losing a paise", () => {
    expect(calculateGst(100001, 5, "add")).toEqual({ basePaise: 100001, gstPaise: 5000, totalPaise: 105001 });
  });
});
