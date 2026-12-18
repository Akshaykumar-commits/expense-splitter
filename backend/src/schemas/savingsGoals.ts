import { z } from "zod";

const amountPaiseSchema = z.number().int().positive().max(2_147_483_647);

export const createSavingsGoalSchema = z.object({
  name: z.string().trim().min(1).max(120),
  targetPaise: amountPaiseSchema,
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Target date must be a valid date in YYYY-MM-DD format").optional(),
}).strict();

export const savingsContributionSchema = z.object({ amountPaise: amountPaiseSchema }).strict();
export const savingsGoalParamsSchema = z.object({ id: z.string().uuid() }).strict();
export const savingsGoalsQuerySchema = z.object({}).strict();
