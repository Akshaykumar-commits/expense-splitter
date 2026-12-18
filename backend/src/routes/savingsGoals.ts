import { Router } from "express";
import { AppError } from "../lib/errors.js";
import { getSavingsDaysLeft, getSavingsProgressPercent, getSavingsRemainingPaise } from "../lib/savingsGoals.js";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../middleware/requireUser.js";
import { createSavingsGoalSchema, savingsContributionSchema, savingsGoalParamsSchema, savingsGoalsQuerySchema } from "../schemas/savingsGoals.js";

export const savingsGoalsRouter = Router();
savingsGoalsRouter.use(requireUser);

savingsGoalsRouter.post("/", async (request, response) => {
  savingsGoalsQuerySchema.parse(request.query);
  const body = createSavingsGoalSchema.parse(request.body);
  const goal = await prisma.savingsGoal.create({ data: {
    userId: request.currentUser!.id,
    name: body.name,
    targetPaise: body.targetPaise,
    ...(body.targetDate ? { targetDate: new Date(`${body.targetDate}T00:00:00.000Z`) } : {}),
  } });
  response.status(201).json(goal);
});

savingsGoalsRouter.get("/", async (request, response) => {
  savingsGoalsQuerySchema.parse(request.query);
  const goals = await prisma.savingsGoal.findMany({
    where: { userId: request.currentUser!.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  const today = new Date();
  response.json(goals.map((goal) => ({
    ...goal,
    progressPercent: getSavingsProgressPercent(goal.savedPaise, goal.targetPaise),
    remainingPaise: getSavingsRemainingPaise(goal.savedPaise, goal.targetPaise),
    daysLeft: goal.targetDate ? getSavingsDaysLeft(goal.targetDate, today) : null,
  })));
});

savingsGoalsRouter.post("/:id/contributions", async (request, response) => {
  const { id } = savingsGoalParamsSchema.parse(request.params);
  savingsGoalsQuerySchema.parse(request.query);
  const { amountPaise } = savingsContributionSchema.parse(request.body);
  const userId = request.currentUser!.id;
  const result = await prisma.$transaction(async (transaction) => {
    const goal = await transaction.savingsGoal.findFirst({ where: { id, userId } });
    if (!goal) throw new AppError(404, "Savings goal not found");
    const updated = await transaction.savingsGoal.updateMany({
      where: { id, userId, savedPaise: { lte: goal.targetPaise - amountPaise } },
      data: { savedPaise: { increment: amountPaise } },
    });
    if (updated.count === 0) {
      const stillExists = await transaction.savingsGoal.findFirst({ where: { id, userId }, select: { id: true } });
      if (!stillExists) throw new AppError(404, "Savings goal not found");
      throw new AppError(400, "That amount would go over your goal");
    }
    const contribution = await transaction.savingsContribution.create({ data: { goalId: id, userId, amountPaise } });
    const updatedGoal = await transaction.savingsGoal.findFirstOrThrow({ where: { id, userId } });
    return { contribution, goal: updatedGoal };
  });
  response.status(201).json(result);
});

savingsGoalsRouter.delete("/:id", async (request, response) => {
  const { id } = savingsGoalParamsSchema.parse(request.params);
  savingsGoalsQuerySchema.parse(request.query);
  const userId = request.currentUser!.id;
  const goal = await prisma.savingsGoal.findFirst({ where: { id, userId }, select: { id: true } });
  if (!goal) throw new AppError(404, "Savings goal not found");
  await prisma.savingsGoal.delete({ where: { id, userId } });
  response.status(204).send();
});
