import { Router } from "express";
import { AppError } from "../lib/errors.js";
import { requireAdmin, requireGroupMember } from "../lib/groupAccess.js";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../middleware/requireUser.js";
import { calculateBalances } from "../lib/splitCalculator.js";
import { addMemberSchema, memberParamsSchema, removeMemberParamsSchema } from "../schemas/members.js";

export const membersRouter = Router();
membersRouter.use(requireUser);

membersRouter.post("/groups/:groupId/members", async (request, response) => {
  const { groupId } = memberParamsSchema.parse(request.params);
  const membership = await requireGroupMember(groupId, request.currentUser!.id);
  requireAdmin(membership.role);
  const { email } = addMemberSchema.parse(request.body);
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) throw new AppError(404, "No user found with that email");
  const existing = await prisma.groupMember.findUnique({ where: { groupId_userId: { groupId, userId: user.id } } });
  if (existing) throw new AppError(409, "User is already a group member");
  const created = await prisma.groupMember.create({ data: { groupId, userId: user.id } });
  response.status(201).json(created);
});

membersRouter.delete("/groups/:groupId/members/:userId", async (request, response) => {
  const { groupId, userId } = removeMemberParamsSchema.parse(request.params);
  const actorMembership = await requireGroupMember(groupId, request.currentUser!.id);
  const targetMembership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId, userId } },
  });
  if (!targetMembership) throw new AppError(404, "Group member not found");
  const isSelf = request.currentUser!.id === userId;
  if (!isSelf) requireAdmin(actorMembership.role);

  const [expenses, settlements] = await Promise.all([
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
  if ((balances[userId] ?? 0) !== 0) throw new AppError(409, "Member has an unsettled balance");

  if (targetMembership.role === "ADMIN") {
    const adminCount = await prisma.groupMember.count({ where: { groupId, role: "ADMIN" } });
    if (adminCount <= 1) throw new AppError(409, "Cannot remove the last group admin");
  }
  await prisma.groupMember.delete({ where: { groupId_userId: { groupId, userId } } });
  response.status(204).send();
});
