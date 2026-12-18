-- CreateTable
CREATE TABLE "SurvivalPlan" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "nextAllowanceDate" TIMESTAMP(3) NOT NULL,
    "allowancePaise" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SurvivalPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SurvivalPlan_userId_key" ON "SurvivalPlan"("userId");

-- AddForeignKey
ALTER TABLE "SurvivalPlan" ADD CONSTRAINT "SurvivalPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
