import type { GroupRole } from "@prisma/client";
import { AppError } from "./errors.js";
import { prisma } from "./prisma.js";

/** Ensure a user belongs to a group and return their membership record. */
export async function requireGroupMember(groupId: string, userId: string) {
  const membership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId, userId } },
  });
  if (!membership) {
    const group = await prisma.group.findUnique({ where: { id: groupId }, select: { id: true } });
    if (!group) throw new AppError(404, "Group not found");
    throw new AppError(403, "You are not a member of this group");
  }
  return membership;
}

/** Ensure a group membership has ADMIN role. */
export function requireAdmin(role: GroupRole): void {
  if (role !== "ADMIN") throw new AppError(403, "Group admin access is required");
}
