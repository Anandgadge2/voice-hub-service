import { getEnv } from './config/env';
import { prisma } from './config/prisma';
import { createApp } from './app';

let cachedApp: ReturnType<typeof createApp> | null = null;

function getApp(): ReturnType<typeof createApp> {
  if (!cachedApp) {
    cachedApp = createApp();
  }
  return cachedApp;
}

async function bootstrap(): Promise<void> {
  const env = getEnv();
  const app = getApp();

  const server = app.listen(env.PORT, () => {
    console.log(`[VoiceHub] Backend listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`[VoiceHub] Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

if (!process.env.VERCEL) {
  void bootstrap();
}

export default function handler(
  req: Parameters<ReturnType<typeof createApp>>[0],
  res: Parameters<ReturnType<typeof createApp>>[1]
): void {
  getApp()(req, res);
}
