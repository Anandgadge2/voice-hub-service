import type { NextFunction, Request, Response } from 'express';
import { validateV3Signature } from 'plivo';
import { getEnv } from '../config/env';
import { getRuntimeSettings } from '../services/settings.service';
import { AppError } from '../utils/errors';

function toPlivoParamRecord(body: unknown): Record<string, string | string[]> {
  if (!body || typeof body !== 'object') {
    return {};
  }
  const params: Record<string, string | string[]> = {};
  for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
    if (Array.isArray(value)) {
      params[key] = value.map((item) => String(item));
    } else if (value !== undefined && value !== null) {
      params[key] = String(value);
    }
  }
  return params;
}

export function buildWebhookUrl(req: Request, configuredBaseUrl: string): string {
  const env = getEnv();
  const baseUrl = configuredBaseUrl.replace(/\/+$/, '');
  if (env.NODE_ENV === 'production') {
    return `${baseUrl}${req.originalUrl}`;
  }
  const host = req.get('host');
  if (!host) {
    return `${baseUrl}${req.originalUrl}`;
  }
  const protocol = req.get('x-forwarded-proto') || req.protocol || 'http';
  return `${protocol}://${host}${req.originalUrl}`;
}

export async function plivoVerify(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const env = getEnv();
    const settings = await getRuntimeSettings();

    if (env.NODE_ENV !== 'production' && settings.skipPlivoSignature) {
      next();
      return;
    }

    const signature = req.header('x-plivo-signature-v3')?.trim();
    const nonce = req.header('x-plivo-signature-v3-nonce')?.trim();

    if (!signature || !nonce) {
      throw new AppError('Missing Plivo V3 signature headers', 401, 'INVALID_PLIVO_SIGNATURE');
    }

    const url = buildWebhookUrl(req, settings.baseUrl);
    const params = req.method === 'POST' ? toPlivoParamRecord(req.body) : {};
    const isValid = validateV3Signature(
      req.method,
      url,
      nonce,
      settings.plivoAuthToken,
      signature,
      params
    );

    if (!isValid) {
      throw new AppError('Invalid Plivo V3 webhook signature', 401, 'INVALID_PLIVO_SIGNATURE');
    }

    next();
  } catch (error: unknown) {
    next(error);
  }
}
