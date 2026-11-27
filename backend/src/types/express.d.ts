import type { Portal } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      portal?: Portal;
    }
  }
}

export {};
