import { z } from "zod";

export const balancesParamsSchema = z.object({ groupId: z.string().uuid() });
export const balancesQuerySchema = z.object({}).strict();
