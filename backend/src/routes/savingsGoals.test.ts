import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";

const app = createApp();
const marker = `savings-goal-${randomUUID()}`;
let userAId = "";
let userBId = "";

async function cleanTestData(): Promise<void> {
  await prisma.$transaction([
    prisma.savingsContribution.deleteMany({ where: { user: { email: { startsWith: marker } } } }),
    prisma.savingsGoal.deleteMany({ where: { user: { email: { startsWith: marker } } } }),
    prisma.user.deleteMany({ where: { email: { startsWith: marker } } }),
  ]);
}

describe("savings goals API", () => {
  beforeAll(async () => {
    await cleanTestData();
    const [userA, userB] = await prisma.$transaction([
      prisma.user.create({ data: { name: "Goal owner", email: `${marker}-a@example.test` } }),
      prisma.user.create({ data: { name: "Other user", email: `${marker}-b@example.test` } }),
    ]);
    userAId = userA.id;
    userBId = userB.id;
  }, 120_000);

  afterAll(async () => {
    try { await cleanTestData(); }
    finally { await prisma.$disconnect(); }
  }, 120_000);

  it("creates a goal, adds money, prevents going over, and keeps goals private", async () => {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + 30);
    const targetDateString = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, "0")}-${String(targetDate.getDate()).padStart(2, "0")}`;
    const created = await request(app).post("/api/me/goals").set("x-user-id", userAId).send({
      name: "Bike", targetPaise: 2_000_000, targetDate: targetDateString,
    });
    expect(created.status).toBe(201);
    const goalId = created.body.id as string;

    expect((await request(app).get("/api/me/goals").set("x-user-id", userBId)).body).toEqual([]);
    expect((await request(app).post(`/api/me/goals/${goalId}/contributions`).set("x-user-id", userBId).send({ amountPaise: 100 })).status).toBe(404);
    expect((await request(app).delete(`/api/me/goals/${goalId}`).set("x-user-id", userBId)).status).toBe(404);

    const added = await request(app).post(`/api/me/goals/${goalId}/contributions`).set("x-user-id", userAId).send({ amountPaise: 500_000 });
    expect(added.status).toBe(201);
    expect(added.body.goal.savedPaise).toBe(500_000);
    const listed = await request(app).get("/api/me/goals").set("x-user-id", userAId);
    expect(listed.body[0]).toMatchObject({ progressPercent: 25, remainingPaise: 1_500_000 });
    expect(typeof listed.body[0].daysLeft).toBe("number");

    const overTarget = await request(app).post(`/api/me/goals/${goalId}/contributions`).set("x-user-id", userAId).send({ amountPaise: 1_500_001 });
    expect(overTarget.status).toBe(400);
    expect((await request(app).get("/api/me/goals").set("x-user-id", userAId)).body[0].savedPaise).toBe(500_000);

    expect((await request(app).delete(`/api/me/goals/${goalId}`).set("x-user-id", userAId)).status).toBe(204);
    expect(await prisma.savingsContribution.count({ where: { goalId } })).toBe(0);
  }, 120_000);
});
