import { Router } from "express";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../middleware/requireUser.js";
import { createUserSchema, lookupUserQuerySchema, updateUserSchema } from "../schemas/users.js";

export const usersRouter = Router();

const userFields = { id: true, name: true, email: true, phone: true, upiId: true, profilePhoto: true, createdAt: true } as const;

usersRouter.post("/", async (request, response) => {
  const body = createUserSchema.parse(request.body);
  const user = await prisma.user.create({
    data: {
      name: body.name,
      email: body.email,
      ...(body.phone !== undefined ? { phone: body.phone } : {}),
      ...(body.upiId !== undefined ? { upiId: body.upiId } : {}),
    },
    select: userFields,
  });
  response.status(201).json(user);
});

usersRouter.get("/lookup", async (request, response) => {
  const { email } = lookupUserQuerySchema.parse(request.query);
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true },
  });
  if (!user) throw new AppError(404, "No user found with that email");
  response.json(user);
});

usersRouter.use(requireUser);

usersRouter.get("/me", (request, response) => {
  response.json(request.currentUser);
});

usersRouter.patch("/me", async (request, response) => {
  const body = updateUserSchema.parse(request.body);
  const user = await prisma.user.update({
    where: { id: request.currentUser!.id },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.phone !== undefined ? { phone: body.phone } : {}),
      ...(body.upiId !== undefined ? { upiId: body.upiId } : {}),
      ...(body.profilePhoto !== undefined ? { profilePhoto: body.profilePhoto } : {}),
    },
    select: userFields,
  });
  response.json(user);
});
