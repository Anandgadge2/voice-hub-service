-- AlterTable
ALTER TABLE "Portal" ADD COLUMN     "callbackSecret" TEXT,
ADD COLUMN     "fallbackOnMissed" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "CallLog" ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "variables" JSONB,
ADD COLUMN     "voice" TEXT;
