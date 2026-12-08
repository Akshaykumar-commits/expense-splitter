import { z } from "zod";

const amountPaise = z.number().int().positive().safe();
const userId = z.string().uuid();

export const expenseParamsSchema = z.object({ groupId: userId });
export const expenseItemParamsSchema = expenseParamsSchema.extend({ expenseId: userId });
export const listExpensesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: userId.optional(),
}).strict();

const baseExpense = {
  description: z.string().trim().min(1).max(500),
  amountPaise,
  paidById: userId,
  expenseDate: z.string().datetime({ offset: true }),
};

export const createExpenseSchema = z.discriminatedUnion("splitType", [
  z.object({ ...baseExpense, splitType: z.literal("EQUAL"), participants: z.array(userId).min(1) }).strict(),
  z.object({ ...baseExpense, splitType: z.literal("AMOUNT"), participants: z.array(z.object({ userId, sharePaise: z.number().int().nonnegative().safe() }).strict()).min(1) }).strict(),
  z.object({ ...baseExpense, splitType: z.literal("PERCENTAGE"), participants: z.array(z.object({ userId, percent: z.number().nonnegative() }).strict()).min(1) }).strict(),
]);
