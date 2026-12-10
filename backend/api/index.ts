/// <reference path="../src/types/express.d.ts" />
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../src/app';

let cachedApp: ReturnType<typeof createApp> | null = null;

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  try {
    if (!cachedApp) {
      cachedApp = createApp();
    }
    if (!req.url) {
      req.url = '/';
    }
    cachedApp(req as never, res as never);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Backend initialization failed';
    console.error('[VercelHandler] Initialization error:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'CONFIG_ERROR', message }));
  }
}
