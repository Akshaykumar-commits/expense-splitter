import { Router } from "express";
import { AppError } from "../lib/errors.js";
import { parseMonthRange, summarizePersonalMoney } from "../lib/personalMoney.js";
import { calculateSmartBudget } from "../lib/smartBudget.js";
import { generateDueRecurringExpenses } from "../lib/recurring.js";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../middleware/requireUser.js";
import {
  createPersonalExpenseSchema,
  personalBudgetParamsSchema,
  personalBudgetSchema,
  personalExpenseListQuerySchema,
  personalExpenseParamsSchema,
  personalSummaryQuerySchema,
  smartBudgetQuerySchema,
  updatePersonalExpenseSchema,
} from "../schemas/personalMoney.js";

export const personalMoneyRouter = Router();
personalMoneyRouter.use(requireUser);

personalMoneyRouter.post("/expenses", async (request, response) => {
  const body = createPersonalExpenseSchema.parse(request.body);
  const expense = await prisma.personalExpense.create({
    data: {
      userId: request.currentUser!.id,
      amountPaise: body.amountPaise,
      category: body.category,
      spentOn: new Date(body.spentOn),
      ...(body.description !== undefined ? { description: body.description } : {}),
    },
  });
  response.status(201).json(expense);
});

personalMoneyRouter.get("/expenses", async (request, response) => {
  const { month, limit, cursor } = personalExpenseListQuerySchema.parse(request.query);
  const { start, end } = parseMonthRange(month);
  await generateDueRecurringExpenses(request.currentUser!.id, month);
  const rows = await prisma.personalExpense.findMany({
    where: {
      userId: request.currentUser!.id,
      deletedAt: null,
      spentOn: { gte: start, lt: end },
    },
    orderBy: [{ spentOn: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  response.json({ items, nextCursor: hasMore ? items.at(-1)?.id ?? null : null });
});

personalMoneyRouter.patch("/expenses/:id", async (request, response) => {
  const { id } = personalExpenseParamsSchema.parse(request.params);
  const body = updatePersonalExpenseSchema.parse(request.body);
  const userId = request.currentUser!.id;
  const existing = await prisma.personalExpense.findFirst({ where: { id, userId, deletedAt: null }, select: { id: true } });
  if (!existing) throw new AppError(404, "Personal expense not found");
  const expense = await prisma.personalExpense.update({
    where: { id, userId },
    data: {
      ...(body.amountPaise !== undefined ? { amountPaise: body.amountPaise } : {}),
      ...(body.category !== undefined ? { category: body.category } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.spentOn !== undefined ? { spentOn: new Date(body.spentOn) } : {}),
    },
  });
  response.json(expense);
});

personalMoneyRouter.delete("/expenses/:id", async (request, response) => {
  const { id } = personalExpenseParamsSchema.parse(request.params);
  const userId = request.currentUser!.id;
  const existing = await prisma.personalExpense.findFirst({ where: { id, userId, deletedAt: null }, select: { id: true } });
  if (!existing) throw new AppError(404, "Personal expense not found");
  await prisma.personalExpense.update({ where: { id, userId }, data: { deletedAt: new Date() } });
  response.status(204).send();
});

personalMoneyRouter.get("/summary", async (request, response) => {
  const { month } = personalSummaryQuerySchema.parse(request.query);
  const { start, end } = parseMonthRange(month);
  const userId = request.currentUser!.id;
  await generateDueRecurringExpenses(userId, month);
  const [expenses, budget] = await Promise.all([
    prisma.personalExpense.findMany({
      where: { userId, deletedAt: null, spentOn: { gte: start, lt: end } },
      select: { amountPaise: true, category: true },
    }),
    prisma.personalBudget.findUnique({ where: { userId_month: { userId, month } }, select: { limitPaise: true } }),
  ]);
  response.json({
    month,
    ...summarizePersonalMoney(expenses, budget),
  });
});

personalMoneyRouter.get("/smart-budget", async (request, response) => {
  const { month } = smartBudgetQuerySchema.parse(request.query);
  const { start, end } = parseMonthRange(month);
  const userId = request.currentUser!.id;
  const [expenses, budget] = await Promise.all([
    prisma.personalExpense.findMany({
      where: { userId, deletedAt: null, spentOn: { gte: start, lt: end } },
      select: { amountPaise: true, spentOn: true },
    }),
    prisma.personalBudget.findUnique({
      where: { userId_month: { userId, month } },
      select: { limitPaise: true },
    }),
  ]);
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const sumSafe = (values: number[]): number => {
    const total = values.reduce((sum, value) => sum + BigInt(value), 0n);
    const result = Number(total);
    if (!Number.isSafeInteger(result)) throw new Error("Smart budget total exceeds the safe integer range");
    return result;
  };
  const spentPaise = sumSafe(expenses.map((expense) => expense.amountPaise));
  const todaySpentPaise = month === todayKey.slice(0, 7)
    ? sumSafe(expenses.filter((expense) => {
      const date = expense.spentOn;
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}` === todayKey;
    }).map((expense) => expense.amountPaise))
    : 0;
  response.json(calculateSmartBudget({ month, limitPaise: budget?.limitPaise ?? null, spentPaise, todaySpentPaise }, today));
});

personalMoneyRouter.put("/budget/:month", async (request, response) => {
  const { month } = personalBudgetParamsSchema.parse(request.params);
  const { limitPaise } = personalBudgetSchema.parse(request.body);
  const userId = request.currentUser!.id;
  const budget = await prisma.personalBudget.upsert({
    where: { userId_month: { userId, month } },
    create: { userId, month, limitPaise },
    update: { limitPaise },
  });
  response.json(budget);
});
