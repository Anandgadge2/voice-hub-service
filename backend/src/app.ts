import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { getEnv } from './config/env';
import { prisma } from './config/prisma';
import { errorHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import { adminRouter } from './routes/admin.routes';
import { callRouter } from './routes/call.routes';
import { plivoRouter } from './routes/plivo.routes';
import { getRuntimeSettings } from './services/settings.service';

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

function isOriginAllowed(requestOrigin: string | undefined, allowedOrigins: string[]): boolean {
  if (!requestOrigin) {
    return true;
  }

  const normalizedRequest = normalizeOrigin(requestOrigin);
  if (allowedOrigins.includes('*')) {
    return true;
  }

  return allowedOrigins.some((pattern) => {
    if (pattern === normalizedRequest) {
      return true;
    }
    if (pattern.includes('*')) {
      const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^.]+');
      return new RegExp(`^${escaped}$`).test(normalizedRequest);
    }
    return false;
  });
}

export function createApp(): express.Express {
  const app = express();
  const env = getEnv();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors((req, callback) => {
      void getRuntimeSettings()
        .then((settings) => {
          const allowedOrigins = Array.from(
            new Set(
              `${settings.corsOrigins},${env.CORS_ORIGINS}`
                .split(',')
                .map(normalizeOrigin)
                .filter(Boolean)
            )
          );
          const requestOrigin = req.header('Origin');
          const allowed = isOriginAllowed(requestOrigin, allowedOrigins);

          callback(null, {
            origin: allowed,
            credentials: true,
            methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
            allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key', 'x-admin-key'],
            optionsSuccessStatus: 204,
          });
        })
        .catch(() => {
          callback(null, { origin: true, credentials: true });
        });
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(requestLogger);

  app.get('/', async (_req, res, next) => {
    try {
      const settings = await getRuntimeSettings();
      const firstOrigin = settings.corsOrigins.split(',')[0]?.trim() || env.CORS_ORIGINS;
      res.status(200).json({
        service: 'voice-hub-backend',
        status: 'ok',
        health: '/health',
        dashboardUrl: firstOrigin,
      });
    } catch (error: unknown) {
      next(error);
    }
  });

  app.get('/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      const settings = await getRuntimeSettings();
      res.status(200).json({
        status: 'ok',
        db: 'connected',
        storageProvider: settings.storageProvider,
      });
    } catch (error: unknown) {
      console.error('[Health] Database check failed:', error);
      res.status(503).json({
        status: 'degraded',
        db: 'disconnected',
      });
    }
  });

  app.post('/webhooks/test-callback', (req, res) => {
    console.log('[MockPortalCallback] Received DTMF callback:', JSON.stringify(req.body));
    res.status(200).json({
      ok: true,
      receivedAt: new Date().toISOString(),
      payload: req.body,
    });
  });

  app.use('/api/v1/calls', callRouter);
  app.use('/webhooks/plivo', plivoRouter);
  app.use('/api/admin', adminRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Route not found' });
  });

  app.use(errorHandler);

  return app;
}
