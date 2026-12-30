import type {
  CreateExpensePayload,
  DebtSuggestion,
  Expense,
  ExpensePage,
  Group,
  GroupBalances,
  GroupMember,
  GroupMembership,
  PublicUser,
  PersonalBudget,
  PersonalExpense,
  PersonalExpenseCategory,
  PersonalExpensePage,
  PersonalMoneySummary,
  RecurringPayment,
  SmartBudget,
  UpcomingRecurringPayments,
  Settlement,
  SettlementStatus,
  SurvivalState,
  SavingsGoal,
  SavingsGoalSummary,
  SavingsContributionResult,
  User,
} from "./types";

const USER_ID_KEY = "expense-splitter-user-id";

export function getCurrentUserId(): string | null {
  return localStorage.getItem(USER_ID_KEY);
}

export function setCurrentUserId(userId: string): void {
  localStorage.setItem(USER_ID_KEY, userId);
}

export function clearCurrentUserId(): void {
  localStorage.removeItem(USER_ID_KEY);
}

function isErrorBody(value: unknown): value is { error: string } {
  return typeof value === "object" && value !== null && "error" in value && typeof value.error === "string";
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body !== undefined) headers.set("Content-Type", "application/json");
  const userId = getCurrentUserId();
  if (userId) headers.set("x-user-id", userId);

  const response = await fetch(path, { ...init, headers });
  if (response.status === 204) return undefined as T;
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(isErrorBody(payload) ? payload.error : `Request failed (${response.status})`);
  }
  return payload as T;
}

function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}

export const api = {
  createUser(input: { name: string; email: string; phone?: string; upiId?: string }): Promise<User> {
    return apiRequest("/api/users", { method: "POST", body: jsonBody(input) });
  },
  getMe(): Promise<User> {
    return apiRequest("/api/users/me");
  },
  updateMe(input: { name?: string; phone?: string | null; upiId?: string | null; profilePhoto?: string | null }): Promise<User> {
    return apiRequest("/api/users/me", { method: "PATCH", body: jsonBody(input) });
  },
  lookupUser(email: string): Promise<PublicUser> {
    return apiRequest(`/api/users/lookup?email=${encodeURIComponent(email)}`);
  },
  listGroups(): Promise<Group[]> {
    return apiRequest("/api/groups");
  },
  createGroup(input: { name: string; description?: string; currency?: string }): Promise<Group> {
    return apiRequest("/api/groups", { method: "POST", body: jsonBody(input) });
  },
  getGroup(groupId: string): Promise<Group> {
    return apiRequest(`/api/groups/${encodeURIComponent(groupId)}`);
  },
  addMember(groupId: string, email: string): Promise<GroupMembership> {
    return apiRequest(`/api/groups/${encodeURIComponent(groupId)}/members`, {
      method: "POST",
      body: jsonBody({ email }),
    });
  },
  getBalances(groupId: string): Promise<GroupBalances> {
    return apiRequest(`/api/groups/${encodeURIComponent(groupId)}/balances`);
  },
  createSettlement(groupId: string, input: DebtSuggestion): Promise<Settlement> {
    return apiRequest(`/api/groups/${encodeURIComponent(groupId)}/settlements`, {
      method: "POST",
      body: jsonBody(input),
    });
  },
  listExpenses(groupId: string, input: { limit: number; cursor?: string }): Promise<ExpensePage> {
    const params = new URLSearchParams({ limit: String(input.limit) });
    if (input.cursor) params.set("cursor", input.cursor);
    return apiRequest(`/api/groups/${encodeURIComponent(groupId)}/expenses?${params.toString()}`);
  },
  createExpense(groupId: string, input: CreateExpensePayload): Promise<Expense> {
    return apiRequest(`/api/groups/${encodeURIComponent(groupId)}/expenses`, {
      method: "POST",
      body: jsonBody(input),
    });
  },
  deleteExpense(groupId: string, expenseId: string): Promise<void> {
    return apiRequest(`/api/groups/${encodeURIComponent(groupId)}/expenses/${encodeURIComponent(expenseId)}`, {
      method: "DELETE",
    });
  },
  listSettlements(groupId: string): Promise<Settlement[]> {
    return apiRequest(`/api/groups/${encodeURIComponent(groupId)}/settlements`);
  },
  updateSettlement(groupId: string, settlementId: string, status: Exclude<SettlementStatus, "PENDING">): Promise<Settlement> {
    return apiRequest(`/api/groups/${encodeURIComponent(groupId)}/settlements/${encodeURIComponent(settlementId)}`, {
      method: "PATCH",
      body: jsonBody({ status }),
    });
  },
  listPersonalExpenses(month: string, input: { limit: number; cursor?: string }): Promise<PersonalExpensePage> {
    const params = new URLSearchParams({ month, limit: String(input.limit) });
    if (input.cursor) params.set("cursor", input.cursor);
    return apiRequest(`/api/me/money/expenses?${params.toString()}`);
  },
  createPersonalExpense(input: {
    amountPaise: number;
    category: PersonalExpenseCategory;
    description?: string;
    spentOn: string;
  }): Promise<PersonalExpense> {
    return apiRequest("/api/me/money/expenses", { method: "POST", body: jsonBody(input) });
  },
  updatePersonalExpense(id: string, input: {
    amountPaise?: number;
    category?: PersonalExpenseCategory;
    description?: string | null;
    spentOn?: string;
  }): Promise<PersonalExpense> {
    return apiRequest(`/api/me/money/expenses/${encodeURIComponent(id)}`, { method: "PATCH", body: jsonBody(input) });
  },
  deletePersonalExpense(id: string): Promise<void> {
    return apiRequest(`/api/me/money/expenses/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
  getPersonalSummary(month: string): Promise<PersonalMoneySummary> {
    return apiRequest(`/api/me/money/summary?month=${encodeURIComponent(month)}`);
  },
  getSmartBudget(month: string): Promise<SmartBudget> {
    return apiRequest(`/api/me/money/smart-budget?month=${encodeURIComponent(month)}`);
  },
  setPersonalBudget(month: string, limitPaise: number): Promise<PersonalBudget> {
    return apiRequest(`/api/me/money/budget/${encodeURIComponent(month)}`, {
      method: "PUT",
      body: jsonBody({ limitPaise }),
    });
  },
  listRecurringPayments(): Promise<RecurringPayment[]> {
    return apiRequest("/api/me/recurring");
  },
  createRecurringPayment(input: { name: string; amountPaise: number; category: PersonalExpenseCategory; dayOfMonth: number }): Promise<RecurringPayment> {
    return apiRequest("/api/me/recurring", { method: "POST", body: jsonBody(input) });
  },
  updateRecurringPayment(id: string, input: Partial<{ name: string; amountPaise: number; category: PersonalExpenseCategory; dayOfMonth: number; active: boolean }>): Promise<RecurringPayment> {
    return apiRequest(`/api/me/recurring/${encodeURIComponent(id)}`, { method: "PATCH", body: jsonBody(input) });
  },
  deleteRecurringPayment(id: string): Promise<RecurringPayment> {
    return apiRequest(`/api/me/recurring/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
  getUpcomingRecurringPayments(days = 7): Promise<UpcomingRecurringPayments> {
    return apiRequest(`/api/me/recurring/upcoming?days=${days}`);
  },
  getSurvival(): Promise<SurvivalState> {
    return apiRequest("/api/me/survival");
  },
  setSurvival(input: { nextAllowanceDate: string; allowancePaise: number }): Promise<SurvivalState["plan"]> {
    return apiRequest("/api/me/survival", { method: "PUT", body: jsonBody(input) });
  },
  deleteSurvival(): Promise<void> {
    return apiRequest("/api/me/survival", { method: "DELETE" });
  },
  listSavingsGoals(): Promise<SavingsGoalSummary[]> {
    return apiRequest("/api/me/goals");
  },
  createSavingsGoal(input: { name: string; targetPaise: number; targetDate?: string }): Promise<SavingsGoal> {
    return apiRequest("/api/me/goals", { method: "POST", body: jsonBody(input) });
  },
  addSavingsContribution(goalId: string, amountPaise: number): Promise<SavingsContributionResult> {
    return apiRequest(`/api/me/goals/${encodeURIComponent(goalId)}/contributions`, {
      method: "POST",
      body: jsonBody({ amountPaise }),
    });
  },
  deleteSavingsGoal(goalId: string): Promise<void> {
    return apiRequest(`/api/me/goals/${encodeURIComponent(goalId)}`, { method: "DELETE" });
  },
};
