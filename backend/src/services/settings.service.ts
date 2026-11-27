import { getEnv } from '../config/env';
import { prisma } from '../config/prisma';

export interface RuntimeSettings {
  plivoAuthId: string;
  plivoAuthToken: string;
  plivoFromNumber: string;
  plivoTtsVoice: string;
  skipPlivoSignature: boolean;
  adminApiKey: string;
  baseUrl: string;
  corsOrigins: string;
  storageProvider: 'cloudinary' | 'gcp';
  cloudinaryCloudName: string;
  cloudinaryApiKey: string;
  cloudinaryApiSecret: string;
  gcpProjectId: string;
  gcpStorageBucket: string;
}

const SETTINGS_CACHE_TTL_MS = 15_000;
let cachedSettings: RuntimeSettings | null = null;
let cacheExpiresAt = 0;

export async function getRuntimeSettings(): Promise<RuntimeSettings> {
  if (
    process.env.NODE_ENV !== 'test' &&
    cachedSettings &&
    Date.now() < cacheExpiresAt
  ) {
    return cachedSettings;
  }

  const env = getEnv();
  const fallback: RuntimeSettings = {
    plivoAuthId: env.PLIVO_AUTH_ID,
    plivoAuthToken: env.PLIVO_AUTH_TOKEN,
    plivoFromNumber: env.PLIVO_FROM_NUMBER,
    plivoTtsVoice: env.PLIVO_TTS_VOICE || 'Polly.Aditi',
    skipPlivoSignature: env.SKIP_PLIVO_SIGNATURE,
    adminApiKey: env.ADMIN_API_KEY,
    baseUrl: env.BASE_URL,
    corsOrigins: env.CORS_ORIGINS,
    storageProvider: env.STORAGE_PROVIDER,
    cloudinaryCloudName: env.CLOUDINARY_CLOUD_NAME,
    cloudinaryApiKey: env.CLOUDINARY_API_KEY,
    cloudinaryApiSecret: env.CLOUDINARY_API_SECRET,
    gcpProjectId: env.GCP_PROJECT_ID,
    gcpStorageBucket: env.GCP_STORAGE_BUCKET,
  };

  try {
    const row = await prisma.systemConfig?.findUnique({
      where: { id: 'default' },
    });
    if (!row) {
      cachedSettings = fallback;
      cacheExpiresAt = Date.now() + SETTINGS_CACHE_TTL_MS;
      return fallback;
    }

    const resolved: RuntimeSettings = {
      plivoAuthId: row.plivoAuthId || fallback.plivoAuthId,
      plivoAuthToken: row.plivoAuthToken || fallback.plivoAuthToken,
      plivoFromNumber: row.plivoFromNumber || fallback.plivoFromNumber,
      plivoTtsVoice: row.plivoTtsVoice || fallback.plivoTtsVoice,
      skipPlivoSignature: row.skipPlivoSignature,
      adminApiKey: row.adminApiKey || fallback.adminApiKey,
      baseUrl: row.baseUrl || fallback.baseUrl,
      corsOrigins: row.corsOrigins || fallback.corsOrigins,
      storageProvider: row.storageProvider === 'gcp' ? 'gcp' : 'cloudinary',
      cloudinaryCloudName: row.cloudinaryCloudName || fallback.cloudinaryCloudName,
      cloudinaryApiKey: row.cloudinaryApiKey || fallback.cloudinaryApiKey,
      cloudinaryApiSecret: row.cloudinaryApiSecret || fallback.cloudinaryApiSecret,
      gcpProjectId: row.gcpProjectId || fallback.gcpProjectId,
      gcpStorageBucket: row.gcpStorageBucket || fallback.gcpStorageBucket,
    };
    cachedSettings = resolved;
    cacheExpiresAt = Date.now() + SETTINGS_CACHE_TTL_MS;
    return resolved;
  } catch {
    return fallback;
  }
}

export async function updateRuntimeSettings(
  patch: Partial<RuntimeSettings>
): Promise<RuntimeSettings> {
  cachedSettings = null;
  cacheExpiresAt = 0;
  const current = await getRuntimeSettings();
  const next: RuntimeSettings = {
    ...current,
    ...patch,
  };

  await prisma.systemConfig.upsert({
    where: { id: 'default' },
    update: next,
    create: {
      id: 'default',
      ...next,
    },
  });

  cachedSettings = next;
  cacheExpiresAt = Date.now() + SETTINGS_CACHE_TTL_MS;
  return next;
}
