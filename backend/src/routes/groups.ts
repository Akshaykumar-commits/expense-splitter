import { Router } from "express";
import { AppError } from "../lib/errors.js";
import { requireAdmin, requireGroupMember } from "../lib/groupAccess.js";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../middleware/requireUser.js";
import { createGroupSchema, groupIdParamsSchema, updateGroupSchema } from "../schemas/groups.js";

export const groupsRouter = Router();
groupsRouter.use(requireUser);

groupsRouter.post("/", async (request, response) => {
  const body = createGroupSchema.parse(request.body);
  const group = await prisma.$transaction(async (transaction) => {
    const created = await transaction.group.create({
      data: {
        name: body.name,
        currency: body.currency,
        createdById: request.currentUser!.id,
        ...(body.description !== undefined ? { description: body.description } : {}),
      },
    });
    await transaction.groupMember.create({
      data: { groupId: created.id, userId: request.currentUser!.id, role: "ADMIN" },
    });
    return created;
  });
  response.status(201).json(group);
});

groupsRouter.get("/", async (request, response) => {
  const memberships = await prisma.groupMember.findMany({
    where: { userId: request.currentUser!.id },
    include: { group: true },
    orderBy: { joinedAt: "desc" },
  });
  response.json(memberships.map(({ group }) => group));
});

groupsRouter.get("/:groupId", async (request, response) => {
  const { groupId } = groupIdParamsSchema.parse(request.params);
  await requireGroupMember(groupId, request.currentUser!.id);
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: {
      members: {
        include: { user: { select: { id: true, name: true, email: true, phone: true, upiId: true, createdAt: true } } },
      },
    },
  });
  if (!group) throw new AppError(404, "Group not found");
  response.json(group);
});

groupsRouter.patch("/:groupId", async (request, response) => {
  const { groupId } = groupIdParamsSchema.parse(request.params);
  const membership = await requireGroupMember(groupId, request.currentUser!.id);
  requireAdmin(membership.role);
  const body = updateGroupSchema.parse(request.body);
  const group = await prisma.group.update({
    where: { id: groupId },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.currency !== undefined ? { currency: body.currency } : {}),
    },
  });
  response.json(group);
});
