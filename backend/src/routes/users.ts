import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../middleware/requireUser.js";
import { createUserSchema, updateUserSchema } from "../schemas/users.js";

export const usersRouter = Router();

const userFields = { id: true, name: true, email: true, phone: true, upiId: true, createdAt: true } as const;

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
    },
    select: userFields,
  });
  response.json(user);
});
