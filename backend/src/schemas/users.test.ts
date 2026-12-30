import { describe, expect, it } from "vitest";
import { updateUserSchema } from "./users.js";

describe("profile photo updates", () => {
  it("accepts a JPEG data URL and photo removal", () => {
    expect(updateUserSchema.safeParse({ profilePhoto: "data:image/jpeg;base64,/9j/AA==" }).success).toBe(true);
    expect(updateUserSchema.safeParse({ profilePhoto: null }).success).toBe(true);
  });

  it("rejects unsupported and oversized photo values", () => {
    expect(updateUserSchema.safeParse({ profilePhoto: "https://example.com/photo.png" }).success).toBe(false);
    expect(updateUserSchema.safeParse({ profilePhoto: "data:image/jpeg;base64," + "A".repeat(80000) }).success).toBe(false);
  });
});
