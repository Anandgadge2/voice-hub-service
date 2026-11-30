import { CallStatus, type Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { DtmfActionRule } from '../types/portal';
import { createOutboundCall } from './plivo.service';
import { AppError } from '../utils/errors';

function extractErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  if (typeof error === 'string' && error.trim()) {
    const firstLine = error.split('\n')[0]?.trim();
    return firstLine || error.trim();
  }
  if (error && typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim()) {
      return msg;
    }
  }
  return 'Plivo call initiation failed';
}

export interface InitiateCallPayload {
  portalId: string;
  phone: string;
  message: string;
  language: string;
  voice?: string;
  dtmfActions?: DtmfActionRule[];
  variables?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  referenceId: string;
  callbackUrl: string;
  idempotencyKey?: string;
}

export async function initiateCall(payload: InitiateCallPayload) {
  if (payload.idempotencyKey) {
    const existing = await prisma.callLog.findUnique({
      where: { idempotencyKey: payload.idempotencyKey },
    });
    if (existing) {
      if (existing.portalId !== payload.portalId) {
        throw new AppError(
          'Idempotency key belongs to a different portal',
          409,
          'IDEMPOTENCY_CONFLICT'
        );
      }
      return { callLog: existing, deduplicated: true };
    }
  }

  const callLog = await prisma.callLog.create({
    data: {
      portalId: payload.portalId,
      referenceId: payload.referenceId,
      idempotencyKey: payload.idempotencyKey ?? null,
      phone: payload.phone,
      message: payload.message,
      language: payload.language,
      voice: payload.voice ?? null,
      dtmfActions: (payload.dtmfActions as unknown as Prisma.InputJsonValue | undefined) ?? undefined,
      variables: (payload.variables as Prisma.InputJsonValue | undefined) ?? undefined,
      metadata: (payload.metadata as Prisma.InputJsonValue | undefined) ?? undefined,
      callbackUrl: payload.callbackUrl,
      status: CallStatus.QUEUED,
    },
  });

  try {
    const plivoResult = await createOutboundCall({
      callId: callLog.id,
      toPhone: callLog.phone,
      voice: payload.voice,
    });

    const updated = await prisma.callLog.update({
      where: { id: callLog.id },
      data: {
        plivoRequestUuid: plivoResult.requestUuid || null,
      },
    });

    return { callLog: updated, deduplicated: false };
  } catch (error: unknown) {
    const reason = extractErrorMessage(error);
    console.error(`[CallService] Plivo error for callId=${callLog.id}: ${reason}`);
    await prisma.callLog.update({
      where: { id: callLog.id },
      data: {
        status: CallStatus.FAILED,
        hangupCause: reason.slice(0, 255),
      },
    });
    throw new AppError(`Failed to initiate Plivo call: ${reason}`, 502, 'PLIVO_API_ERROR');
  }
}
