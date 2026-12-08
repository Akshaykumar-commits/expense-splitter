import { z } from "zod";

export const groupIdParamsSchema = z.object({ groupId: z.string().uuid() });

export const createGroupSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).optional(),
  currency: z.string().trim().length(3).default("INR"),
}).strict();

export const updateGroupSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  currency: z.string().trim().length(3).optional(),
}).strict().refine((body) => Object.keys(body).length > 0, "At least one field is required");
