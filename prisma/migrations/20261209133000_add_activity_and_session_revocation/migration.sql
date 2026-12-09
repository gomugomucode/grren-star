-- CreateEnum
CREATE TYPE "EnquiryEntityType" AS ENUM ('LEAD', 'RFQ');

-- CreateEnum
CREATE TYPE "EnquiryActivityType" AS ENUM ('CREATED', 'STATUS_CHANGED', 'FOLLOW_UP_CHANGED', 'NOTE_ADDED', 'ASSIGNMENT_CHANGED');

-- CreateTable
CREATE TABLE "EnquiryActivity" (
    "id" TEXT NOT NULL,
    "entityType" "EnquiryEntityType" NOT NULL,
    "leadId" TEXT,
    "rfqId" TEXT,
    "type" "EnquiryActivityType" NOT NULL,
    "actor" TEXT NOT NULL,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EnquiryActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RevokedAdminSession" (
    "jti" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RevokedAdminSession_pkey" PRIMARY KEY ("jti")
);

-- CreateIndex
CREATE INDEX "EnquiryActivity_leadId_createdAt_idx" ON "EnquiryActivity"("leadId", "createdAt");

-- CreateIndex
CREATE INDEX "EnquiryActivity_rfqId_createdAt_idx" ON "EnquiryActivity"("rfqId", "createdAt");

-- CreateIndex
CREATE INDEX "EnquiryActivity_entityType_createdAt_idx" ON "EnquiryActivity"("entityType", "createdAt");

-- CreateIndex
CREATE INDEX "RevokedAdminSession_expiresAt_idx" ON "RevokedAdminSession"("expiresAt");

-- AddForeignKey
ALTER TABLE "EnquiryActivity" ADD CONSTRAINT "EnquiryActivity_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnquiryActivity" ADD CONSTRAINT "EnquiryActivity_rfqId_fkey" FOREIGN KEY ("rfqId") REFERENCES "RfqRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
