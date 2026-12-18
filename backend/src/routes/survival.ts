import { Router } from "express";
import { AppError } from "../lib/errors.js";
import { calculateSurvival, sumUpcomingBillsPaise } from "../lib/survival.js";
import { prisma } from "../lib/prisma.js";
import { requireUser } from "../middleware/requireUser.js";
import { survivalPlanSchema, survivalQuerySchema } from "../schemas/personalMoney.js";

export const survivalRouter = Router();
survivalRouter.use(requireUser);

function localDateFromDay(value: string): Date {
  const [year = 0, month = 1, day = 1] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

survivalRouter.put("/", async (request, response) => {
  survivalQuerySchema.parse(request.query);
  const body = survivalPlanSchema.parse(request.body);
  if (body.nextAllowanceDate < localDateKey(new Date())) throw new AppError(400, "Next allowance date must be today or later");
  const userId = request.currentUser!.id;
  const plan = await prisma.survivalPlan.upsert({
    where: { userId },
    create: { userId, allowancePaise: body.allowancePaise, nextAllowanceDate: new Date(`${body.nextAllowanceDate}T00:00:00.000Z`) },
    update: { allowancePaise: body.allowancePaise, nextAllowanceDate: new Date(`${body.nextAllowanceDate}T00:00:00.000Z`) },
  });
  response.json(plan);
});

survivalRouter.get("/", async (request, response) => {
  survivalQuerySchema.parse(request.query);
  const userId = request.currentUser!.id;
  const plan = await prisma.survivalPlan.findUnique({ where: { userId } });
  if (!plan) {
    response.json({ plan: null, calculation: null });
    return;
  }
  const today = new Date();
  const allowanceDate = localDateFromDay(plan.nextAllowanceDate.toISOString().slice(0, 10));
  const cycleStart = new Date(plan.updatedAt.getFullYear(), plan.updatedAt.getMonth(), plan.updatedAt.getDate());
  const [expenses, recurringPayments] = await Promise.all([
    prisma.personalExpense.findMany({
      where: { userId, deletedAt: null, spentOn: { gte: cycleStart } },
      select: { amountPaise: true },
    }),
    prisma.recurringPayment.findMany({ where: { userId, active: true } }),
  ]);
  const spentBig = expenses.reduce((total, expense) => total + BigInt(expense.amountPaise), 0n);
  const spentPaise = Number(spentBig);
  if (!Number.isSafeInteger(spentPaise)) throw new AppError(400, "Spending exceeds the safe integer range");
  const bills = sumUpcomingBillsPaise(recurringPayments, today, allowanceDate);
  const calculation = calculateSurvival({
    allowancePaise: plan.allowancePaise,
    spentPaise,
    upcomingBillsPaise: bills.totalPaise,
    upcomingBillCount: bills.count,
    planUpdatedAt: plan.updatedAt,
    nextAllowanceDate: allowanceDate,
    today,
  });
  response.json({ plan, calculation });
});

survivalRouter.delete("/", async (request, response) => {
  survivalQuerySchema.parse(request.query);
  await prisma.survivalPlan.deleteMany({ where: { userId: request.currentUser!.id } });
  response.status(204).send();
});
