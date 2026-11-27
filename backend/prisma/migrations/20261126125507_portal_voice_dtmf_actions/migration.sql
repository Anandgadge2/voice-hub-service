-- AlterTable
ALTER TABLE "Portal" ADD COLUMN     "defaultLanguage" TEXT NOT NULL DEFAULT 'en-IN',
ADD COLUMN     "defaultScript" TEXT,
ADD COLUMN     "defaultVoice" TEXT NOT NULL DEFAULT 'Polly.Aditi',
ADD COLUMN     "dtmfActions" JSONB NOT NULL DEFAULT '[]';
