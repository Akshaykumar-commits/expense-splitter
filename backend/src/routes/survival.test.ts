import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";

const app = createApp();
const marker = `survival-${randomUUID()}`;
let userAId = "";
let userBId = "";

async function cleanTestData(): Promise<void> {
  await prisma.$transaction([
    prisma.recurringPayment.deleteMany({ where: { user: { email: { startsWith: marker } } } }),
    prisma.survivalPlan.deleteMany({ where: { user: { email: { startsWith: marker } } } }),
    prisma.personalExpense.deleteMany({ where: { user: { email: { startsWith: marker } } } }),
    prisma.user.deleteMany({ where: { email: { startsWith: marker } } }),
  ]);
}

describe("survival plan API", () => {
  beforeAll(async () => {
    await cleanTestData();
    const [userA, userB] = await prisma.$transaction([
      prisma.user.create({ data: { name: "Survival A", email: `${marker}-a@example.test` } }),
      prisma.user.create({ data: { name: "Survival B", email: `${marker}-b@example.test` } }),
    ]);
    userAId = userA.id;
    userBId = userB.id;
  }, 120_000);

  afterAll(async () => {
    try { await cleanTestData(); }
    finally { await prisma.$disconnect(); }
  }, 120_000);

  it("counts only this user's expenses and subtracts recurring bills", async () => {
    const today = new Date();
    const date = (offset: number) => {
      const result = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
      return `${result.getFullYear()}-${String(result.getMonth() + 1).padStart(2, "0")}-${String(result.getDate()).padStart(2, "0")}`;
    };
    const allowanceDate = date(15);
    const created = await request(app).put("/api/me/survival").set("x-user-id", userAId).send({ nextAllowanceDate: allowanceDate, allowancePaise: 1_000_000 });
    expect(created.status).toBe(200);
    const beforeSpending = await request(app).get("/api/me/survival").set("x-user-id", userAId);
    expect(beforeSpending.body.calculation.safePerDayPaise).toBe(66_666);
    const plan = created.body as { updatedAt: string };
    await prisma.personalExpense.createMany({ data: [
      { userId: userAId, amountPaise: 400_000, category: "FOOD", spentOn: new Date(plan.updatedAt) },
      { userId: userBId, amountPaise: 900_000, category: "FOOD", spentOn: new Date(plan.updatedAt) },
    ] });
    await prisma.recurringPayment.create({ data: {
      userId: userAId, name: "Rent", amountPaise: 100_000, category: "HOME", dayOfMonth: today.getDate() + 1,
    } });

    const result = await request(app).get("/api/me/survival").set("x-user-id", userAId);
    expect(result.status).toBe(200);
    expect(result.body.calculation).toMatchObject({
      currentBalancePaise: 600_000,
      upcomingBillsPaise: 100_000,
      safeToSpendPaise: 500_000,
      daysUntilAllowance: 15,
      safePerDayPaise: 33_333,
    });
  }, 120_000);

  it("returns no plan for another user and supports deleting the plan", async () => {
    const empty = await request(app).get("/api/me/survival").set("x-user-id", userBId);
    expect(empty.body).toEqual({ plan: null, calculation: null });
    const date = new Date();
    date.setDate(date.getDate() + 1);
    const nextDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const created = await request(app).put("/api/me/survival").set("x-user-id", userBId).send({ nextAllowanceDate: nextDate, allowancePaise: 20_000 });
    expect(created.status).toBe(200);
    expect((await request(app).delete("/api/me/survival").set("x-user-id", userBId)).status).toBe(204);
  }, 120_000);
});
