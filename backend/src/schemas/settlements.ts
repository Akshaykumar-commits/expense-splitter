import { z } from "zod";

export const settlementParamsSchema = z.object({ groupId: z.string().uuid() });
export const settlementItemParamsSchema = settlementParamsSchema.extend({ settlementId: z.string().uuid() });
export const createSettlementSchema = z.object({
  fromUserId: z.string().uuid(),
  toUserId: z.string().uuid(),
  amountPaise: z.number().int().positive().safe(),
  note: z.string().trim().max(500).optional(),
}).strict().refine((body) => body.fromUserId !== body.toUserId, {
  message: "fromUserId and toUserId must be different",
});
export const updateSettlementSchema = z.object({ status: z.enum(["PAID", "CONFIRMED"]) }).strict();
