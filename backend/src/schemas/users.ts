import { z } from "zod";

export const lookupUserQuerySchema = z.object({
  email: z.string().trim().email(),
}).strict();

export const createUserSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(320),
  phone: z.string().trim().max(40).optional(),
  upiId: z.string().trim().max(120).optional(),
}).strict();

export const updateUserSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  upiId: z.string().trim().max(120).nullable().optional(),
  profilePhoto: z.string().max(80000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/).nullable().optional(),
}).strict().refine((body) => Object.keys(body).length > 0, "At least one field is required");
