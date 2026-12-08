import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";

const app = createApp();
const runId = randomUUID();
const marker = `routes-${runId}`;

async function cleanTestData(): Promise<void> {
  await prisma.$transaction([
    prisma.settlement.deleteMany({ where: { group: { name: { startsWith: marker } } } }),
    prisma.expenseShare.deleteMany({ where: { expense: { group: { name: { startsWith: marker } } } } }),
    prisma.expense.deleteMany({ where: { group: { name: { startsWith: marker } } } }),
    prisma.groupMember.deleteMany({ where: { group: { name: { startsWith: marker } } } }),
    prisma.group.deleteMany({ where: { name: { startsWith: marker } } }),
    prisma.user.deleteMany({ where: { email: { startsWith: marker } } }),
  ]);
}

async function createTestUser(emailName: string, name: string): Promise<{ id: string; email: string }> {
  const email = `${marker}-${emailName}@example.test`;
  const response = await request(app).post("/api/users").send({ name, email });
  expect(response.status).toBe(201);
  return { id: response.body.id as string, email };
}

describe("expense and settlement API", () => {
  beforeAll(async () => {
    await cleanTestData();
  }, 120_000);

  afterAll(async () => {
    try {
      await cleanTestData();
    } finally {
      await prisma.$disconnect();
    }
  }, 120_000);

  it("creates users and a group, tracks expenses and settlements, and excludes deleted expenses", async () => {
    const [owner, friend, outsider] = await Promise.all([
      createTestUser("owner", "Route Test Owner"),
      createTestUser("friend", "Route Test Friend"),
      createTestUser("outsider", "Route Test Outsider"),
    ]);

    const groupResponse = await request(app)
      .post("/api/groups")
      .set("x-user-id", owner.id)
      .send({ name: marker, description: "Integration test group" });
    expect(groupResponse.status).toBe(201);
    const groupId = groupResponse.body.id as string;

    const addedFriend = await request(app)
      .post(`/api/groups/${groupId}/members`)
      .set("x-user-id", owner.id)
      .send({ email: friend.email });
    expect(addedFriend.status).toBe(201);

    const fetchedGroup = await request(app).get(`/api/groups/${groupId}`).set("x-user-id", owner.id);
    expect(fetchedGroup.status).toBe(200);
    expect(fetchedGroup.body.members).toHaveLength(2);
    const forbidden = await request(app).get(`/api/groups/${groupId}`).set("x-user-id", outsider.id);
    expect(forbidden.status).toBe(403);

    const createdExpense = await request(app)
      .post(`/api/groups/${groupId}/expenses`)
      .set("x-user-id", owner.id)
      .send({
        description: "Shared meal",
        amountPaise: 101,
        paidById: owner.id,
        expenseDate: new Date().toISOString(),
        splitType: "EQUAL",
        participants: [owner.id, friend.id],
      });
    expect(createdExpense.status).toBe(201);
    expect(createdExpense.body.shares).toHaveLength(2);
    expect(createdExpense.body.shares.reduce((sum: number, share: { sharePaise: number }) => sum + share.sharePaise, 0)).toBe(101);
    const expenseId = createdExpense.body.id as string;
    const friendShare = (createdExpense.body.shares as Array<{ userId: string; sharePaise: number }>)
      .find((share) => share.userId === friend.id)?.sharePaise;
    expect(friendShare).toBeDefined();

    const getBalances = async () => request(app)
      .get(`/api/groups/${groupId}/balances`)
      .set("x-user-id", owner.id);
    const beforeSettlement = await getBalances();
    expect(beforeSettlement.status).toBe(200);
    expect(beforeSettlement.body.balances[friend.id]).toBe(-friendShare!);

    const unsettledRemoval = await request(app)
      .delete(`/api/groups/${groupId}/members/${friend.id}`)
      .set("x-user-id", owner.id);
    expect(unsettledRemoval.status).toBe(409);

    const settlementResponse = await request(app)
      .post(`/api/groups/${groupId}/settlements`)
      .set("x-user-id", owner.id)
      .send({ fromUserId: friend.id, toUserId: owner.id, amountPaise: friendShare });
    expect(settlementResponse.status).toBe(201);
    const settlementId = settlementResponse.body.id as string;

    const pendingBalances = await getBalances();
    expect(pendingBalances.body.balances).toEqual(beforeSettlement.body.balances);

    const paidResponse = await request(app)
      .patch(`/api/groups/${groupId}/settlements/${settlementId}`)
      .set("x-user-id", friend.id)
      .send({ status: "PAID" });
    expect(paidResponse.status).toBe(200);
    const paidBalances = await getBalances();
    expect(paidBalances.body.balances[friend.id]).toBe(0);
    expect(paidBalances.body.balances[owner.id]).toBe(0);

    const confirmedResponse = await request(app)
      .patch(`/api/groups/${groupId}/settlements/${settlementId}`)
      .set("x-user-id", owner.id)
      .send({ status: "CONFIRMED" });
    expect(confirmedResponse.status).toBe(200);
    const confirmedBalances = await getBalances();
    expect(confirmedBalances.body.balances[friend.id]).toBe(0);

    const secondExpense = await request(app)
      .post(`/api/groups/${groupId}/expenses`)
      .set("x-user-id", owner.id)
      .send({
        description: "Expense to delete",
        amountPaise: 200,
        paidById: owner.id,
        expenseDate: new Date().toISOString(),
        splitType: "EQUAL",
        participants: [owner.id, friend.id],
      });
    expect(secondExpense.status).toBe(201);

    const beforeDelete = await getBalances();
    expect(beforeDelete.body.balances[friend.id]).toBeLessThan(0);
    const deleteResponse = await request(app)
      .delete(`/api/groups/${groupId}/expenses/${secondExpense.body.id as string}`)
      .set("x-user-id", owner.id);
    expect(deleteResponse.status).toBe(204);
    const afterDelete = await getBalances();
    expect(afterDelete.body.balances[friend.id]).toBe(0);
    expect(afterDelete.body.balances[owner.id]).toBe(0);
    expect(afterDelete.body.suggestedPayments).toEqual([]);

    const removedFriend = await request(app)
      .delete(`/api/groups/${groupId}/members/${friend.id}`)
      .set("x-user-id", owner.id);
    expect(removedFriend.status).toBe(204);

    const nonDeletedExpenses = await request(app)
      .get(`/api/groups/${groupId}/expenses`)
      .set("x-user-id", owner.id);
    expect(nonDeletedExpenses.status).toBe(200);
    expect(nonDeletedExpenses.body.items.map((item: { id: string }) => item.id)).toContain(expenseId);
  }, 120_000);
});
