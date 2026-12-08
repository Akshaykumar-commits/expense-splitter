import { Router } from "express";
import { requireGroupMember } from "../lib/groupAccess.js";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../middleware/requireUser.js";
import { calculateBalances, simplifyDebts } from "../lib/splitCalculator.js";
import { balancesParamsSchema, balancesQuerySchema } from "../schemas/balances.js";

export const balancesRouter = Router();
balancesRouter.use(requireUser);

balancesRouter.get("/groups/:groupId/balances", async (request, response) => {
  const { groupId } = balancesParamsSchema.parse(request.params);
  balancesQuerySchema.parse(request.query);
  await requireGroupMember(groupId, request.currentUser!.id);
  const [members, expenses, settlements] = await Promise.all([
    prisma.groupMember.findMany({ where: { groupId }, select: { userId: true } }),
    prisma.expense.findMany({
      where: { groupId, deletedAt: null },
      select: { paidById: true, amountPaise: true, shares: { select: { userId: true, sharePaise: true } } },
    }),
    prisma.settlement.findMany({
      where: { groupId },
      select: { fromUserId: true, toUserId: true, amountPaise: true, status: true },
    }),
  ]);
  const balances = calculateBalances(expenses, settlements);
  for (const member of members) balances[member.userId] ??= 0;
  const orderedBalances = Object.fromEntries(Object.entries(balances).sort(([a], [b]) => a.localeCompare(b)));
  response.json({ balances: orderedBalances, suggestedPayments: simplifyDebts(orderedBalances) });
});
