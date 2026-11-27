/// <reference path="../types/express.d.ts" />
import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/errors';

export async function portalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const apiKey = req.header('x-api-key')?.trim();
    if (!apiKey) {
      throw new AppError('Missing x-api-key header', 401, 'UNAUTHORIZED');
    }

    const portal = await prisma.portal.findUnique({
      where: { apiKey },
    });

    if (!portal) {
      throw new AppError('Invalid portal API key', 401, 'UNAUTHORIZED');
    }

    if (!portal.isActive) {
      throw new AppError('Portal is currently inactive', 403, 'PORTAL_INACTIVE');
    }

    req.portal = portal;
    next();
  } catch (error: unknown) {
    next(error);
  }
}
