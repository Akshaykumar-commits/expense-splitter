import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";

const app = createApp();
const marker = `smart-budget-${randomUUID()}`;
let userAId = "";
let userBId = "";

async function cleanTestData(): Promise<void> {
  await prisma.$transaction([
    prisma.personalExpense.deleteMany({ where: { user: { email: { startsWith: marker } } } }),
    prisma.personalBudget.deleteMany({ where: { user: { email: { startsWith: marker } } } }),
    prisma.user.deleteMany({ where: { email: { startsWith: marker } } }),
  ]);
}

describe("smart budget API", () => {
  beforeAll(async () => {
    await cleanTestData();
    const [userA, userB] = await prisma.$transaction([
      prisma.user.create({ data: { name: "Smart Budget A", email: `${marker}-a@example.test` } }),
      prisma.user.create({ data: { name: "Smart Budget B", email: `${marker}-b@example.test` } }),
    ]);
    userAId = userA.id;
    userBId = userB.id;
  }, 120_000);

  afterAll(async () => {
    try { await cleanTestData(); }
    finally { await prisma.$disconnect(); }
  }, 120_000);

  it("uses this user's budget and spending to calculate daily allowance", async () => {
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const spentOn = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).toISOString();
    const noHeader = await request(app).get(`/api/me/money/smart-budget?month=${month}`);
    expect(noHeader.status).toBe(401);

    const initial = await request(app).get(`/api/me/money/smart-budget?month=${month}`).set("x-user-id", userAId);
    expect(initial.status).toBe(200);
    expect(initial.body).toMatchObject({ limitPaise: null, spentPaise: 0, status: "NO_BUDGET" });

    const setBudget = await request(app).put(`/api/me/money/budget/${month}`).set("x-user-id", userAId).send({ limitPaise: 1_000_000 });
    expect(setBudget.status).toBe(200);
    const beforeSpending = await request(app).get(`/api/me/money/smart-budget?month=${month}`).set("x-user-id", userAId);
    expect(beforeSpending.body.limitPaise).toBe(1_000_000);
    const daysLeft = beforeSpending.body.daysLeft as number;
    expect(beforeSpending.body.dailyAllowancePaise).toBe(Math.floor(1_000_000 / daysLeft));

    const ownExpense = await request(app).post("/api/me/money/expenses").set("x-user-id", userAId).send({
      amountPaise: 400_000, category: "FOOD", description: "Monthly spending", spentOn,
    });
    expect(ownExpense.status).toBe(201);
    const otherExpense = await request(app).post("/api/me/money/expenses").set("x-user-id", userBId).send({
      amountPaise: 200_000, category: "FOOD", description: "Private spending", spentOn,
    });
    expect(otherExpense.status).toBe(201);

    const afterSpending = await request(app).get(`/api/me/money/smart-budget?month=${month}`).set("x-user-id", userAId);
    expect(afterSpending.status).toBe(200);
    expect(afterSpending.body).toMatchObject({
      limitPaise: 1_000_000,
      spentPaise: 400_000,
      remainingPaise: 600_000,
      todaySpentPaise: 400_000,
      dailyAllowancePaise: Math.floor(600_000 / daysLeft),
    });

    const userBResult = await request(app).get(`/api/me/money/smart-budget?month=${month}`).set("x-user-id", userBId);
    expect(userBResult.body).toMatchObject({ limitPaise: null, spentPaise: 200_000, status: "NO_BUDGET" });
    const invalidQuery = await request(app).get(`/api/me/money/smart-budget?month=${month}&extra=1`).set("x-user-id", userAId);
    expect(invalidQuery.status).toBe(400);
  }, 120_000);
});
