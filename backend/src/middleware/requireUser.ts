import type { NextFunction, Request, Response } from "express";
import type { User } from "@prisma/client";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { z } from "zod";

export type CurrentUser = Pick<User, "id" | "name" | "email" | "phone" | "upiId" | "profilePhoto" | "createdAt">;

declare global {
  namespace Express {
    interface Request {
      currentUser?: CurrentUser;
    }
  }
}

/** Authenticate MVP requests using x-user-id; TODO: replace with real authentication. */
export async function requireUser(request: Request, _response: Response, next: NextFunction): Promise<void> {
  try {
    const userId = request.header("x-user-id");
    if (!userId) throw new AppError(401, "x-user-id header is required");
    if (!z.string().uuid().safeParse(userId).success) throw new AppError(401, "Unknown user");
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, phone: true, upiId: true, profilePhoto: true, createdAt: true },
    });
    if (!user) throw new AppError(401, "Unknown user");
    request.currentUser = user;
    next();
  } catch (error) {
    next(error);
  }
}
