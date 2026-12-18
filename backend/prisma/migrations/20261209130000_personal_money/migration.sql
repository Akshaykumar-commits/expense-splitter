-- CreateEnum
CREATE TYPE "PersonalExpenseCategory" AS ENUM ('FOOD', 'TRANSPORT', 'BILLS', 'HEALTH', 'EDUCATION', 'SHOPPING', 'HOME', 'OTHER');

-- CreateTable
CREATE TABLE "PersonalExpense" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "category" "PersonalExpenseCategory" NOT NULL,
    "description" TEXT,
    "spentOn" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "PersonalExpense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonalBudget" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "month" TEXT NOT NULL,
    "limitPaise" INTEGER NOT NULL,

    CONSTRAINT "PersonalBudget_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PersonalExpense_userId_spentOn_idx" ON "PersonalExpense"("userId", "spentOn");

-- CreateIndex
CREATE INDEX "PersonalBudget_userId_idx" ON "PersonalBudget"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PersonalBudget_userId_month_key" ON "PersonalBudget"("userId", "month");

-- AddForeignKey
ALTER TABLE "PersonalExpense" ADD CONSTRAINT "PersonalExpense_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalBudget" ADD CONSTRAINT "PersonalBudget_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
