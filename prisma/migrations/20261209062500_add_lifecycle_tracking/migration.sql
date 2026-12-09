-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'LOST');

-- CreateEnum
CREATE TYPE "RfqStatus" AS ENUM ('NEW', 'REVIEWING', 'QUOTED', 'APPROVED', 'REJECTED', 'COMPLETED');

-- AlterTable
ALTER TABLE "RfqRequest"
ADD COLUMN "status" "RfqStatus" NOT NULL DEFAULT 'NEW',
ADD COLUMN "source" TEXT NOT NULL DEFAULT 'website_rfq',
ADD COLUMN "followUpAt" TIMESTAMP(3),
ADD COLUMN "internalNotes" TEXT,
ADD COLUMN "assignedTo" TEXT,
ADD COLUMN "emailDelivered" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "emailStatus" TEXT NOT NULL DEFAULT 'pending',
ADD COLUMN "emailError" TEXT,
ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "Lead"
ADD COLUMN "status" "LeadStatus" NOT NULL DEFAULT 'NEW',
ADD COLUMN "source" TEXT NOT NULL DEFAULT 'website_contact',
ADD COLUMN "followUpAt" TIMESTAMP(3),
ADD COLUMN "internalNotes" TEXT,
ADD COLUMN "assignedTo" TEXT,
ADD COLUMN "emailDelivered" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "emailStatus" TEXT NOT NULL DEFAULT 'pending',
ADD COLUMN "emailError" TEXT,
ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "RfqRequest_status_createdAt_idx" ON "RfqRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "RfqRequest_createdAt_idx" ON "RfqRequest"("createdAt");

-- CreateIndex
CREATE INDEX "RfqRequest_email_idx" ON "RfqRequest"("email");

-- CreateIndex
CREATE INDEX "RfqRequest_followUpAt_idx" ON "RfqRequest"("followUpAt");

-- CreateIndex
CREATE INDEX "Lead_status_createdAt_idx" ON "Lead"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Lead_createdAt_idx" ON "Lead"("createdAt");

-- CreateIndex
CREATE INDEX "Lead_email_idx" ON "Lead"("email");

-- CreateIndex
CREATE INDEX "Lead_followUpAt_idx" ON "Lead"("followUpAt");
