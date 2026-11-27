-- CreateEnum
CREATE TYPE "CallStatus" AS ENUM ('QUEUED', 'ANSWERED', 'COMPLETED', 'NO_ANSWER', 'FAILED');

-- CreateTable
CREATE TABLE "Portal" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "apiKey" TEXT NOT NULL,
    "defaultCallbackUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Portal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CallLog" (
    "id" UUID NOT NULL,
    "portalId" UUID NOT NULL,
    "referenceId" TEXT NOT NULL,
    "idempotencyKey" TEXT,
    "phone" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en-IN',
    "callbackUrl" TEXT NOT NULL,
    "plivoRequestUuid" TEXT,
    "plivoCallUuid" TEXT,
    "digitPressed" TEXT,
    "durationSec" INTEGER NOT NULL DEFAULT 0,
    "estimatedCostInr" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "CallStatus" NOT NULL DEFAULT 'QUEUED',
    "hangupCause" TEXT,
    "recordingUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CallLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WebhookDelivery" (
    "id" UUID NOT NULL,
    "callLogId" UUID NOT NULL,
    "targetUrl" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "httpStatus" INTEGER,
    "responseBody" TEXT,
    "success" BOOLEAN NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WebhookDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Portal_name_key" ON "Portal"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Portal_apiKey_key" ON "Portal"("apiKey");

-- CreateIndex
CREATE UNIQUE INDEX "CallLog_idempotencyKey_key" ON "CallLog"("idempotencyKey");

-- CreateIndex
CREATE INDEX "CallLog_portalId_createdAt_idx" ON "CallLog"("portalId", "createdAt");

-- CreateIndex
CREATE INDEX "CallLog_status_idx" ON "CallLog"("status");

-- CreateIndex
CREATE INDEX "CallLog_phone_idx" ON "CallLog"("phone");

-- CreateIndex
CREATE INDEX "CallLog_referenceId_idx" ON "CallLog"("referenceId");

-- CreateIndex
CREATE INDEX "WebhookDelivery_callLogId_createdAt_idx" ON "WebhookDelivery"("callLogId", "createdAt");

-- AddForeignKey
ALTER TABLE "CallLog" ADD CONSTRAINT "CallLog_portalId_fkey" FOREIGN KEY ("portalId") REFERENCES "Portal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WebhookDelivery" ADD CONSTRAINT "WebhookDelivery_callLogId_fkey" FOREIGN KEY ("callLogId") REFERENCES "CallLog"("id") ON DELETE CASCADE ON UPDATE CASCADE;
