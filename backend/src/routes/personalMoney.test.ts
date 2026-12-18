import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";

const app = createApp();
const runId = randomUUID();
const marker = `personal-money-${runId}`;
let userAId = "";
let userBId = "";

async function cleanTestData(): Promise<void> {
  await prisma.$transaction([
    prisma.personalExpense.deleteMany({ where: { user: { email: { startsWith: marker } } } }),
    prisma.personalBudget.deleteMany({ where: { user: { email: { startsWith: marker } } } }),
    prisma.user.deleteMany({ where: { email: { startsWith: marker } } }),
  ]);
}

describe("personal money API privacy and totals", () => {
  beforeAll(async () => {
    await cleanTestData();
    const [userA, userB] = await prisma.$transaction([
      prisma.user.create({ data: { name: "Money Test A", email: `${marker}-a@example.test` } }),
      prisma.user.create({ data: { name: "Money Test B", email: `${marker}-b@example.test` } }),
    ]);
    userAId = userA.id;
    userBId = userB.id;
  }, 120_000);

  afterAll(async () => {
    try {
      await cleanTestData();
    } finally {
      await prisma.$disconnect();
    }
  }, 120_000);

  it("creates, lists, edits, summarizes, budgets, isolates, and soft deletes personal expenses", async () => {
    const month = new Date().toISOString().slice(0, 7);
    const first = await request(app)
      .post("/api/me/money/expenses")
      .set("x-user-id", userAId)
      .send({ amountPaise: 12000, category: "FOOD", description: "Lunch", spentOn: `${month}-05T12:00:00.000Z` });
    expect(first.status).toBe(201);
    const firstId = first.body.id as string;

    const second = await request(app)
      .post("/api/me/money/expenses")
      .set("x-user-id", userAId)
      .send({ amountPaise: 8000, category: "TRANSPORT", spentOn: `${month}-12T12:00:00.000Z` });
    expect(second.status).toBe(201);
    const secondId = second.body.id as string;

    const ownList = await request(app).get(`/api/me/money/expenses?month=${month}`).set("x-user-id", userAId);
    expect(ownList.status).toBe(200);
    expect(ownList.body.items.map((item: { id: string }) => item.id)).toEqual([secondId, firstId]);

    const budget = await request(app)
      .put(`/api/me/money/budget/${month}`)
      .set("x-user-id", userAId)
      .send({ limitPaise: 30000 });
    expect(budget.status).toBe(200);

    const edited = await request(app)
      .patch(`/api/me/money/expenses/${firstId}`)
      .set("x-user-id", userAId)
      .send({ amountPaise: 15000, category: "HOME", description: "Updated lunch" });
    expect(edited.status).toBe(200);

    const summary = await request(app).get(`/api/me/money/summary?month=${month}`).set("x-user-id", userAId);
    expect(summary.status).toBe(200);
    expect(summary.body).toMatchObject({
      month,
      totalSpentPaise: 23000,
      count: 2,
      byCategory: { FOOD: 0, TRANSPORT: 8000, HOME: 15000 },
      budget: { limitPaise: 30000, remainingPaise: 7000 },
    });

    const otherList = await request(app).get(`/api/me/money/expenses?month=${month}`).set("x-user-id", userBId);
    expect(otherList.status).toBe(200);
    expect(otherList.body.items).toEqual([]);
    const otherSummary = await request(app).get(`/api/me/money/summary?month=${month}`).set("x-user-id", userBId);
    expect(otherSummary.status).toBe(200);
    expect(otherSummary.body.totalSpentPaise).toBe(0);
    expect(otherSummary.body.count).toBe(0);
    expect(otherSummary.body.budget).toBeNull();

    const crossUserEdit = await request(app)
      .patch(`/api/me/money/expenses/${firstId}`)
      .set("x-user-id", userBId)
      .send({ description: "Should not be seen" });
    expect(crossUserEdit.status).toBe(404);
    const crossUserDelete = await request(app)
      .delete(`/api/me/money/expenses/${firstId}`)
      .set("x-user-id", userBId);
    expect(crossUserDelete.status).toBe(404);

    const deleted = await request(app)
      .delete(`/api/me/money/expenses/${secondId}`)
      .set("x-user-id", userAId);
    expect(deleted.status).toBe(204);
    const listAfterDelete = await request(app).get(`/api/me/money/expenses?month=${month}`).set("x-user-id", userAId);
    expect(listAfterDelete.body.items.map((item: { id: string }) => item.id)).toEqual([firstId]);
    const summaryAfterDelete = await request(app).get(`/api/me/money/summary?month=${month}`).set("x-user-id", userAId);
    expect(summaryAfterDelete.body).toMatchObject({ totalSpentPaise: 15000, count: 1, budget: { limitPaise: 30000, remainingPaise: 15000 } });
  }, 120_000);
});
