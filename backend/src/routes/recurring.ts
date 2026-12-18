import { Router } from "express";
import { AppError } from "../lib/errors.js";
import { getUpcomingRecurringPayments } from "../lib/recurring.js";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../middleware/requireUser.js";
import {
  recurringPaymentCreateSchema,
  recurringPaymentParamsSchema,
  recurringPaymentUpdateSchema,
  upcomingRecurringQuerySchema,
} from "../schemas/personalMoney.js";

export const recurringRouter = Router();
recurringRouter.use(requireUser);

recurringRouter.post("/", async (request, response) => {
  const body = recurringPaymentCreateSchema.parse(request.body);
  const payment = await prisma.recurringPayment.create({ data: { ...body, userId: request.currentUser!.id } });
  response.status(201).json(payment);
});

recurringRouter.get("/", async (request, response) => {
  const payments = await prisma.recurringPayment.findMany({
    where: { userId: request.currentUser!.id },
    orderBy: [{ active: "desc" }, { dayOfMonth: "asc" }, { name: "asc" }],
  });
  response.json(payments);
});

recurringRouter.patch("/:id", async (request, response) => {
  const { id } = recurringPaymentParamsSchema.parse(request.params);
  const body = recurringPaymentUpdateSchema.parse(request.body);
  const userId = request.currentUser!.id;
  const existing = await prisma.recurringPayment.findFirst({ where: { id, userId }, select: { id: true } });
  if (!existing) throw new AppError(404, "Recurring payment not found");
  const payment = await prisma.recurringPayment.update({ where: { id }, data: {
    ...(body.name !== undefined ? { name: body.name } : {}),
    ...(body.amountPaise !== undefined ? { amountPaise: body.amountPaise } : {}),
    ...(body.category !== undefined ? { category: body.category } : {}),
    ...(body.dayOfMonth !== undefined ? { dayOfMonth: body.dayOfMonth } : {}),
    ...(body.active !== undefined ? { active: body.active } : {}),
  } });
  response.json(payment);
});

recurringRouter.delete("/:id", async (request, response) => {
  const { id } = recurringPaymentParamsSchema.parse(request.params);
  const userId = request.currentUser!.id;
  const existing = await prisma.recurringPayment.findFirst({ where: { id, userId }, select: { id: true } });
  if (!existing) throw new AppError(404, "Recurring payment not found");
  const payment = await prisma.recurringPayment.update({ where: { id }, data: { active: false } });
  response.json(payment);
});

recurringRouter.get("/upcoming", async (request, response) => {
  const { days } = upcomingRecurringQuerySchema.parse(request.query);
  const payments = await prisma.recurringPayment.findMany({ where: { userId: request.currentUser!.id, active: true } });
  const items = getUpcomingRecurringPayments(payments, days, new Date()).map(({ id, name, amountPaise, category, dayOfMonth, daysUntilDue }) => ({
    id, name, amountPaise, category, dayOfMonth, daysUntilDue,
  }));
  const totalDuePaise = items.reduce((total, item) => total + BigInt(item.amountPaise), 0n);
  const total = Number(totalDuePaise);
  if (!Number.isSafeInteger(total)) throw new Error("Upcoming recurring total exceeds safe integer range");
  response.json({ items, totalDuePaise: total });
});
