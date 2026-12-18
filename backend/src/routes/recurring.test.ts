import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";

const app = createApp();
const marker = `recurring-${randomUUID()}`;
let userAId = "";
let userBId = "";

async function cleanTestData(): Promise<void> {
  await prisma.$transaction([
    prisma.recurringPayment.deleteMany({ where: { user: { email: { startsWith: marker } } } }),
    prisma.personalExpense.deleteMany({ where: { user: { email: { startsWith: marker } } } }),
    prisma.personalBudget.deleteMany({ where: { user: { email: { startsWith: marker } } } }),
    prisma.user.deleteMany({ where: { email: { startsWith: marker } } }),
  ]);
}

describe("recurring payments API", () => {
  beforeAll(async () => {
    await cleanTestData();
    const [userA, userB] = await prisma.$transaction([
      prisma.user.create({ data: { name: "Recurring A", email: `${marker}-a@example.test` } }),
      prisma.user.create({ data: { name: "Recurring B", email: `${marker}-b@example.test` } }),
    ]);
    userAId = userA.id;
    userBId = userB.id;
  }, 120_000);

  afterAll(async () => {
    try { await cleanTestData(); }
    finally { await prisma.$disconnect(); }
  }, 120_000);

  it("creates, lists privately, pauses and generates a due bill only once", async () => {
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const created = await request(app).post("/api/me/recurring").set("x-user-id", userAId).send({
      name: "Rent", amountPaise: 800_000, category: "HOME", dayOfMonth: 1,
    });
    expect(created.status).toBe(201);
    const paymentId = created.body.id as string;

    const ownList = await request(app).get("/api/me/recurring").set("x-user-id", userAId);
    expect(ownList.status).toBe(200);
    expect(ownList.body).toHaveLength(1);
    expect(ownList.body[0]).toMatchObject({ id: paymentId, name: "Rent", amountPaise: 800_000, active: true });
    const otherList = await request(app).get("/api/me/recurring").set("x-user-id", userBId);
    expect(otherList.status).toBe(200);
    expect(otherList.body).toEqual([]);
    const crossUserEdit = await request(app).patch(`/api/me/recurring/${paymentId}`).set("x-user-id", userBId).send({ name: "Not yours" });
    expect(crossUserEdit.status).toBe(404);
    const crossUserDelete = await request(app).delete(`/api/me/recurring/${paymentId}`).set("x-user-id", userBId);
    expect(crossUserDelete.status).toBe(404);

    const paused = await request(app).patch(`/api/me/recurring/${paymentId}`).set("x-user-id", userAId).send({ active: false });
    expect(paused.status).toBe(200);
    expect(paused.body.active).toBe(false);
    const resumed = await request(app).patch(`/api/me/recurring/${paymentId}`).set("x-user-id", userAId).send({ active: true });
    expect(resumed.status).toBe(200);

    const firstLoad = await request(app).get(`/api/me/money/expenses?month=${month}`).set("x-user-id", userAId);
    expect(firstLoad.status).toBe(200);
    const summary = await request(app).get(`/api/me/money/summary?month=${month}`).set("x-user-id", userAId);
    expect(summary.status).toBe(200);
    const secondLoad = await request(app).get(`/api/me/money/expenses?month=${month}`).set("x-user-id", userAId);
    expect(secondLoad.status).toBe(200);
    const generated = await prisma.personalExpense.findMany({ where: { userId: userAId, description: "Rent", spentOn: { gte: new Date(now.getFullYear(), now.getMonth(), 1), lt: new Date(now.getFullYear(), now.getMonth() + 1, 1) } } });
    expect(generated).toHaveLength(1);
    expect(generated[0]).toMatchObject({ amountPaise: 800_000, category: "HOME" });
    const logs = await prisma.recurringPaymentLog.count({ where: { recurringPaymentId: paymentId, month } });
    expect(logs).toBe(1);
  }, 120_000);
});
