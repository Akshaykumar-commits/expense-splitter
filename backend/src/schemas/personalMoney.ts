import { z } from "zod";
import { PERSONAL_EXPENSE_CATEGORIES, parseMonthRange } from "../lib/personalMoney.js";

const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).refine((month) => {
  try { parseMonthRange(month); return true; } catch { return false; }
}, "Month must be a valid YYYY-MM value");

const amountPaiseSchema = z.number().int().positive().max(2_147_483_647);
const categorySchema = z.enum(PERSONAL_EXPENSE_CATEGORIES);
const spentOnSchema = z.string().datetime({ offset: true });
const descriptionSchema = z.string().trim().max(500);

export const createPersonalExpenseSchema = z.object({
  amountPaise: amountPaiseSchema,
  category: categorySchema,
  description: descriptionSchema.optional(),
  spentOn: spentOnSchema,
}).strict();

export const updatePersonalExpenseSchema = z.object({
  amountPaise: amountPaiseSchema.optional(),
  category: categorySchema.optional(),
  description: descriptionSchema.nullable().optional(),
  spentOn: spentOnSchema.optional(),
}).strict().refine((body) => Object.keys(body).length > 0, "At least one field is required");

export const personalExpenseParamsSchema = z.object({ id: z.string().uuid() }).strict();
export const personalExpenseListQuerySchema = z.object({
  month: monthSchema,
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().uuid().optional(),
}).strict();
export const personalSummaryQuerySchema = z.object({ month: monthSchema }).strict();
export const smartBudgetQuerySchema = z.object({ month: monthSchema }).strict();
export const personalBudgetParamsSchema = z.object({ month: monthSchema }).strict();
export const personalBudgetSchema = z.object({ limitPaise: amountPaiseSchema }).strict();

export const recurringPaymentCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  amountPaise: amountPaiseSchema,
  category: categorySchema,
  dayOfMonth: z.number().int().min(1).max(28),
}).strict();
export const recurringPaymentUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  amountPaise: amountPaiseSchema.optional(),
  category: categorySchema.optional(),
  dayOfMonth: z.number().int().min(1).max(28).optional(),
  active: z.boolean().optional(),
}).strict().refine((body) => Object.keys(body).length > 0, "At least one field is required");
export const recurringPaymentParamsSchema = z.object({ id: z.string().uuid() }).strict();
export const upcomingRecurringQuerySchema = z.object({ days: z.coerce.number().int().min(1).max(90).default(7) }).strict();
export const survivalPlanSchema = z.object({
  nextAllowanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Next allowance date must be a valid date in YYYY-MM-DD format"),
  allowancePaise: amountPaiseSchema,
}).strict();
export const survivalQuerySchema = z.object({}).strict();
