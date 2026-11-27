-- CreateTable
CREATE TABLE "SystemConfig" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "plivoAuthId" TEXT NOT NULL DEFAULT '',
    "plivoAuthToken" TEXT NOT NULL DEFAULT '',
    "plivoFromNumber" TEXT NOT NULL DEFAULT '',
    "plivoTtsVoice" TEXT NOT NULL DEFAULT 'Polly.Aditi',
    "skipPlivoSignature" BOOLEAN NOT NULL DEFAULT true,
    "adminApiKey" TEXT NOT NULL DEFAULT '',
    "baseUrl" TEXT NOT NULL DEFAULT 'http://localhost:8080',
    "corsOrigins" TEXT NOT NULL DEFAULT 'http://localhost:3000',
    "storageProvider" TEXT NOT NULL DEFAULT 'cloudinary',
    "cloudinaryCloudName" TEXT NOT NULL DEFAULT '',
    "cloudinaryApiKey" TEXT NOT NULL DEFAULT '',
    "cloudinaryApiSecret" TEXT NOT NULL DEFAULT '',
    "gcpProjectId" TEXT NOT NULL DEFAULT '',
    "gcpStorageBucket" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemConfig_pkey" PRIMARY KEY ("id")
);
