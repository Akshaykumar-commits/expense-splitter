import { Router } from "express";
import { AppError } from "../lib/errors.js";
import { requireAdmin, requireGroupMember } from "../lib/groupAccess.js";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../middleware/requireUser.js";
import { splitByAmount, splitByPercentage, splitEqual, type AmountShare } from "../lib/splitCalculator.js";
import { createExpenseSchema, expenseItemParamsSchema, expenseParamsSchema, listExpensesQuerySchema } from "../schemas/expenses.js";

export const expensesRouter = Router();
expensesRouter.use(requireUser);

expensesRouter.post("/groups/:groupId/expenses", async (request, response) => {
  const { groupId } = expenseParamsSchema.parse(request.params);
  await requireGroupMember(groupId, request.currentUser!.id);
  const body = createExpenseSchema.parse(request.body);
  const participantIds = body.splitType === "EQUAL"
    ? body.participants
    : body.participants.map(({ userId }) => userId);
  const requiredIds = [...new Set([body.paidById, ...participantIds])];
  const memberships = await prisma.groupMember.findMany({
    where: { groupId, userId: { in: requiredIds } },
    select: { userId: true },
  });
  if (memberships.length !== requiredIds.length) {
    throw new AppError(400, "Payer and all participants must be members of the group");
  }

  let shares: AmountShare[];
  if (body.splitType === "EQUAL") shares = splitEqual(body.amountPaise, body.participants);
  else if (body.splitType === "AMOUNT") shares = splitByAmount(body.amountPaise, body.participants);
  else shares = splitByPercentage(body.amountPaise, body.participants);

  const expense = await prisma.$transaction(async (transaction) => transaction.expense.create({
    data: {
      groupId,
      description: body.description,
      amountPaise: body.amountPaise,
      paidById: body.paidById,
      createdById: request.currentUser!.id,
      expenseDate: new Date(body.expenseDate),
      shares: { create: shares },
    },
    include: { shares: true },
  }));
  response.status(201).json(expense);
});

expensesRouter.get("/groups/:groupId/expenses", async (request, response) => {
  const { groupId } = expenseParamsSchema.parse(request.params);
  await requireGroupMember(groupId, request.currentUser!.id);
  const { limit, cursor } = listExpensesQuerySchema.parse(request.query);
  const rows = await prisma.expense.findMany({
    where: { groupId, deletedAt: null },
    orderBy: [{ expenseDate: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { shares: true },
  });
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  response.json({ items, nextCursor: hasMore ? items.at(-1)?.id ?? null : null });
});

expensesRouter.get("/groups/:groupId/expenses/:expenseId", async (request, response) => {
  const { groupId, expenseId } = expenseItemParamsSchema.parse(request.params);
  await requireGroupMember(groupId, request.currentUser!.id);
  const expense = await prisma.expense.findFirst({
    where: { id: expenseId, groupId, deletedAt: null },
    include: { shares: true },
  });
  if (!expense) throw new AppError(404, "Expense not found");
  response.json(expense);
});

expensesRouter.delete("/groups/:groupId/expenses/:expenseId", async (request, response) => {
  const { groupId, expenseId } = expenseItemParamsSchema.parse(request.params);
  const membership = await requireGroupMember(groupId, request.currentUser!.id);
  const expense = await prisma.expense.findFirst({ where: { id: expenseId, groupId, deletedAt: null } });
  if (!expense) throw new AppError(404, "Expense not found");
  if (expense.createdById !== request.currentUser!.id && membership.role !== "ADMIN") {
    requireAdmin(membership.role);
  }
  await prisma.expense.update({ where: { id: expenseId }, data: { deletedAt: new Date() } });
  response.status(204).send();
});
