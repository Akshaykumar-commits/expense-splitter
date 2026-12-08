import { Router } from "express";
import { AppError } from "../lib/errors.js";
import { requireAdmin, requireGroupMember } from "../lib/groupAccess.js";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../middleware/requireUser.js";
import { createSettlementSchema, settlementItemParamsSchema, settlementParamsSchema, updateSettlementSchema } from "../schemas/settlements.js";

export const settlementsRouter = Router();
settlementsRouter.use(requireUser);

settlementsRouter.post("/groups/:groupId/settlements", async (request, response) => {
  const { groupId } = settlementParamsSchema.parse(request.params);
  await requireGroupMember(groupId, request.currentUser!.id);
  const body = createSettlementSchema.parse(request.body);
  const members = await prisma.groupMember.findMany({
    where: { groupId, userId: { in: [body.fromUserId, body.toUserId] } },
    select: { userId: true },
  });
  if (members.length !== 2) throw new AppError(400, "Both settlement users must be group members");
  const settlement = await prisma.settlement.create({
    data: {
      groupId,
      fromUserId: body.fromUserId,
      toUserId: body.toUserId,
      amountPaise: body.amountPaise,
      ...(body.note !== undefined ? { note: body.note } : {}),
    },
  });
  response.status(201).json(settlement);
});

settlementsRouter.patch("/groups/:groupId/settlements/:settlementId", async (request, response) => {
  const { groupId, settlementId } = settlementItemParamsSchema.parse(request.params);
  const membership = await requireGroupMember(groupId, request.currentUser!.id);
  const { status } = updateSettlementSchema.parse(request.body);
  const settlement = await prisma.settlement.findFirst({ where: { id: settlementId, groupId } });
  if (!settlement) throw new AppError(404, "Settlement not found");
  if (status === "PAID" && settlement.fromUserId !== request.currentUser!.id) {
    throw new AppError(403, "Only the payer can mark a settlement as paid");
  }
  if (status === "CONFIRMED" && settlement.toUserId !== request.currentUser!.id && membership.role !== "ADMIN") {
    requireAdmin(membership.role);
  }
  const updated = await prisma.settlement.update({
    where: { id: settlementId },
    data: { status, ...(status === "PAID" ? { paidAt: new Date() } : {}) },
  });
  response.json(updated);
});

settlementsRouter.get("/groups/:groupId/settlements", async (request, response) => {
  const { groupId } = settlementParamsSchema.parse(request.params);
  await requireGroupMember(groupId, request.currentUser!.id);
  const settlements = await prisma.settlement.findMany({
    where: { groupId },
    orderBy: { createdAt: "desc" },
  });
  response.json(settlements);
});
