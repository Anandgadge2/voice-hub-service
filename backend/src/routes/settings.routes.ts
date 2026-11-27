import { v2 as cloudinary } from 'cloudinary';
import { Storage } from '@google-cloud/storage';
import { Router } from 'express';
import { z } from 'zod';
import { getPlivoClient } from '../config/plivo';
import { getRuntimeSettings, updateRuntimeSettings } from '../services/settings.service';
import { voiceSchema } from '../types/portal';
import { asyncHandler } from '../utils/errors';

const updateSettingsSchema = z.object({
  plivoAuthId: z.string().trim().optional(),
  plivoAuthToken: z.string().trim().optional(),
  plivoFromNumber: z.string().trim().optional(),
  plivoTtsVoice: voiceSchema.optional(),
  skipPlivoSignature: z.boolean().optional(),
  adminApiKey: z.string().trim().min(8).optional(),
  baseUrl: z.string().trim().url('BASE_URL must be a valid URL').optional(),
  corsOrigins: z.string().trim().min(1).optional(),
  storageProvider: z.enum(['cloudinary', 'gcp']).optional(),
  cloudinaryCloudName: z.string().trim().optional(),
  cloudinaryApiKey: z.string().trim().optional(),
  cloudinaryApiSecret: z.string().trim().optional(),
  gcpProjectId: z.string().trim().optional(),
  gcpStorageBucket: z.string().trim().optional(),
});

export const settingsRouter = Router();

settingsRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const settings = await getRuntimeSettings();
    res.status(200).json(settings);
  })
);

settingsRouter.patch(
  '/',
  asyncHandler(async (req, res) => {
    const patch = updateSettingsSchema.parse(req.body);
    const updated = await updateRuntimeSettings(patch);
    console.log('[Settings] Updated SystemConfig in NeonDB');
    res.status(200).json(updated);
  })
);

settingsRouter.post(
  '/test',
  asyncHandler(async (_req, res) => {
    const settings = await getRuntimeSettings();

    const checkPlivo = async (): Promise<{ ok: boolean; detail: string }> => {
      if (!settings.plivoAuthId || !settings.plivoAuthToken) {
        return { ok: false, detail: 'Not configured' };
      }
      try {
        const client = getPlivoClient(settings.plivoAuthId, settings.plivoAuthToken);
        const account = await client.accounts.get();
        return {
          ok: true,
          detail: `Connected (${account.name || settings.plivoAuthId})`,
        };
      } catch (err: unknown) {
        return {
          ok: false,
          detail: err instanceof Error ? err.message : 'Plivo authentication failed',
        };
      }
    };

    const checkStorage = async (): Promise<{ ok: boolean; detail: string }> => {
      if (settings.storageProvider === 'cloudinary') {
        if (
          !settings.cloudinaryCloudName ||
          !settings.cloudinaryApiKey ||
          !settings.cloudinaryApiSecret
        ) {
          return { ok: false, detail: 'Not configured' };
        }
        try {
          cloudinary.config({
            cloud_name: settings.cloudinaryCloudName,
            api_key: settings.cloudinaryApiKey,
            api_secret: settings.cloudinaryApiSecret,
            secure: true,
          });
          const ping = (await cloudinary.api.ping()) as { status?: string };
          return {
            ok: ping.status === 'ok',
            detail: `Cloudinary (${settings.cloudinaryCloudName}): ${ping.status ?? 'ok'}`,
          };
        } catch (err: unknown) {
          return {
            ok: false,
            detail: err instanceof Error ? err.message : 'Cloudinary ping failed',
          };
        }
      }

      if (!settings.gcpStorageBucket) {
        return { ok: false, detail: 'Not configured' };
      }
      try {
        const storage = new Storage({ projectId: settings.gcpProjectId || undefined });
        const [exists] = await storage.bucket(settings.gcpStorageBucket).exists();
        return {
          ok: exists,
          detail: exists
            ? `GCP Bucket reachable (${settings.gcpStorageBucket})`
            : `GCP Bucket not found (${settings.gcpStorageBucket})`,
        };
      } catch (err: unknown) {
        return {
          ok: false,
          detail: err instanceof Error ? err.message : 'GCP bucket check failed',
        };
      }
    };

    const withTimeout = async <T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> => {
      let timer: NodeJS.Timeout | undefined;
      try {
        return await Promise.race([
          promise,
          new Promise<T>((resolve) => {
            timer = setTimeout(() => resolve(fallback), ms);
          }),
        ]);
      } finally {
        if (timer) clearTimeout(timer);
      }
    };

    const [plivoStatus, storageStatus] = await Promise.all([
      withTimeout(checkPlivo(), 3800, { ok: false, detail: 'Plivo check timed out (>3.8s)' }),
      withTimeout(checkStorage(), 3800, { ok: false, detail: 'Storage check timed out (>3.8s)' }),
    ]);
    res.status(200).json({ plivo: plivoStatus, storage: storageStatus });
  })
);
