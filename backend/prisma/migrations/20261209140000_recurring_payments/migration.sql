CREATE TABLE "RecurringPayment" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "category" "PersonalExpenseCategory" NOT NULL,
    "dayOfMonth" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RecurringPayment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RecurringPaymentLog" (
    "id" UUID NOT NULL,
    "recurringPaymentId" UUID NOT NULL,
    "month" TEXT NOT NULL,
    "expenseId" UUID NOT NULL,
    CONSTRAINT "RecurringPaymentLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "RecurringPayment_userId_idx" ON "RecurringPayment"("userId");
CREATE UNIQUE INDEX "RecurringPaymentLog_recurringPaymentId_month_key"
    ON "RecurringPaymentLog"("recurringPaymentId", "month");

ALTER TABLE "RecurringPayment"
    ADD CONSTRAINT "RecurringPayment_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RecurringPaymentLog"
    ADD CONSTRAINT "RecurringPaymentLog_recurringPaymentId_fkey"
    FOREIGN KEY ("recurringPaymentId") REFERENCES "RecurringPayment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RecurringPaymentLog"
    ADD CONSTRAINT "RecurringPaymentLog_expenseId_fkey"
    FOREIGN KEY ("expenseId") REFERENCES "PersonalExpense"("id") ON DELETE CASCADE ON UPDATE CASCADE;
