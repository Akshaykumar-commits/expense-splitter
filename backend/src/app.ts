import cors from "cors";
import express from "express";
import { AppError } from "./lib/errors.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { balancesRouter } from "./routes/balances.js";
import { expensesRouter } from "./routes/expenses.js";
import { groupsRouter } from "./routes/groups.js";
import { membersRouter } from "./routes/members.js";
import { personalMoneyRouter } from "./routes/personalMoney.js";
import { recurringRouter } from "./routes/recurring.js";
import { settlementsRouter } from "./routes/settlements.js";
import { savingsGoalsRouter } from "./routes/savingsGoals.js";
import { survivalRouter } from "./routes/survival.js";
import { usersRouter } from "./routes/users.js";

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.get("/api/health", (_request, response) => response.json({ status: "ok" }));
  app.use("/api/users", usersRouter);
  app.use("/api/me/money", personalMoneyRouter);
  app.use("/api/me/recurring", recurringRouter);
  app.use("/api/me/survival", survivalRouter);
  app.use("/api/me/goals", savingsGoalsRouter);
  app.use("/api/groups", groupsRouter);
  app.use("/api", membersRouter);
  app.use("/api", expensesRouter);
  app.use("/api", settlementsRouter);
  app.use("/api", balancesRouter);
  app.use((_request, _response, next) => next(new AppError(404, "Route not found")));
  app.use(errorHandler);
  return app;
}
