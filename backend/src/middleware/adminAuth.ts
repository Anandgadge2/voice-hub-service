import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { getRuntimeSettings } from '../services/settings.service';
import { AppError } from '../utils/errors';

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function adminAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminKey = req.header('x-admin-key')?.trim();
    if (!adminKey) {
      throw new AppError('Missing x-admin-key header', 401, 'UNAUTHORIZED');
    }

    const settings = await getRuntimeSettings();
    const expectedKey = settings.adminApiKey;
    if (!expectedKey || !safeCompare(adminKey, expectedKey)) {
      throw new AppError('Invalid admin API key', 401, 'UNAUTHORIZED');
    }

    next();
  } catch (error: unknown) {
    next(error);
  }
}
