import { z } from "zod";

export const memberParamsSchema = z.object({ groupId: z.string().uuid() });
export const removeMemberParamsSchema = memberParamsSchema.extend({ userId: z.string().uuid() });
export const addMemberSchema = z.object({ email: z.string().trim().email() }).strict();
