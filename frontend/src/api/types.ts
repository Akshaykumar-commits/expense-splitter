export interface User {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  upiId: string | null;
  profilePhoto?: string | null;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
}

export interface GroupMembership {
  id: string;
  groupId: string;
  userId: string;
  role: "ADMIN" | "MEMBER";
  joinedAt: string;
}

export interface GroupMember extends GroupMembership {
  user: User;
}

export interface Group {
  id: string;
  name: string;
  description: string | null;
  currency: string;
  createdById: string;
  createdAt: string;
  members?: GroupMember[];
}

export interface ExpenseShare {
  id: string;
  expenseId: string;
  userId: string;
  sharePaise: number;
}

export interface Expense {
  id: string;
  groupId: string;
  description: string;
  amountPaise: number;
  paidById: string;
  createdById: string;
  expenseDate: string;
  createdAt: string;
  deletedAt: string | null;
  shares?: ExpenseShare[];
}

export type SettlementStatus = "PENDING" | "PAID" | "CONFIRMED";

export type PersonalExpenseCategory = "FOOD" | "TRANSPORT" | "BILLS" | "HEALTH" | "EDUCATION" | "SHOPPING" | "HOME" | "OTHER" | "SUBSCRIPTION";

export interface PersonalExpense {
  id: string;
  userId: string;
  amountPaise: number;
  category: PersonalExpenseCategory;
  description: string | null;
  spentOn: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface PersonalExpensePage {
  items: PersonalExpense[];
  nextCursor: string | null;
}

export interface PersonalMoneySummary {
  month: string;
  totalSpentPaise: number;
  count: number;
  byCategory: Record<PersonalExpenseCategory, number>;
  budget: { limitPaise: number; remainingPaise: number } | null;
}

export interface PersonalBudget {
  id: string;
  userId: string;
  month: string;
  limitPaise: number;
}

export interface SmartBudget {
  month: string;
  limitPaise: number | null;
  spentPaise: number;
  remainingPaise: number | null;
  daysLeft: number;
  dailyAllowancePaise: number | null;
  status: "SAFE" | "TIGHT" | "OVER" | "NO_BUDGET";
  todaySpentPaise: number;
  paceStatus: "ON_TRACK" | "OVER_TODAY";
}

export interface RecurringPayment {
  id: string;
  userId: string;
  name: string;
  amountPaise: number;
  category: PersonalExpenseCategory;
  dayOfMonth: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpcomingRecurringPayment {
  id: string;
  name: string;
  amountPaise: number;
  category: PersonalExpenseCategory;
  dayOfMonth: number;
  daysUntilDue: number;
}

export interface UpcomingRecurringPayments {
  items: UpcomingRecurringPayment[];
  totalDuePaise: number;
}

export interface SurvivalPlan {
  id: string;
  userId: string;
  nextAllowanceDate: string;
  allowancePaise: number;
  createdAt: string;
  updatedAt: string;
}

export interface SurvivalCalculation {
  currentBalancePaise: number;
  daysUntilAllowance: number;
  upcomingBillsPaise: number;
  safeToSpendPaise: number;
  safePerDayPaise: number | null;
  status: "SAFE" | "TIGHT" | "RUN_OUT";
  runOutDate: string | null;
}

export interface SurvivalState {
  plan: SurvivalPlan | null;
  calculation: SurvivalCalculation | null;
}

export interface SavingsGoal {
  id: string;
  userId: string;
  name: string;
  targetPaise: number;
  savedPaise: number;
  targetDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsGoalSummary extends SavingsGoal {
  progressPercent: number;
  remainingPaise: number;
  daysLeft: number | null;
}

export interface SavingsContribution {
  id: string;
  goalId: string;
  userId: string;
  amountPaise: number;
  createdAt: string;
}

export interface SavingsContributionResult {
  contribution: SavingsContribution;
  goal: SavingsGoal;
}

export interface Settlement {
  id: string;
  groupId: string;
  fromUserId: string;
  toUserId: string;
  amountPaise: number;
  status: SettlementStatus;
  note: string | null;
  createdAt: string;
  paidAt: string | null;
}

export interface DebtSuggestion {
  fromUserId: string;
  toUserId: string;
  amountPaise: number;
}

export interface GroupBalances {
  balances: Record<string, number>;
  suggestedPayments: DebtSuggestion[];
}

export interface ExpensePage {
  items: Expense[];
  nextCursor: string | null;
}

export type CreateExpensePayload =
  | {
      description: string;
      amountPaise: number;
      paidById: string;
      expenseDate: string;
      splitType: "EQUAL";
      participants: string[];
    }
  | {
      description: string;
      amountPaise: number;
      paidById: string;
      expenseDate: string;
      splitType: "AMOUNT";
      participants: Array<{ userId: string; sharePaise: number }>;
    }
  | {
      description: string;
      amountPaise: number;
      paidById: string;
      expenseDate: string;
      splitType: "PERCENTAGE";
      participants: Array<{ userId: string; percent: number }>;
    };
