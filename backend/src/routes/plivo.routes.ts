import { CallStatus } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { plivoVerify } from '../middleware/plivoVerify';
import { dispatchCallbackAsync } from '../services/callback.service';
import {
  buildAnswerXml,
  buildDtmfXml,
  calculateEstimatedCostInr,
} from '../services/plivo.service';
import { findDtmfRule, voiceSchema } from '../types/portal';
import { AppError, asyncHandler } from '../utils/errors';

const callIdQuerySchema = z.object({
  callId: z.string().uuid('Invalid callId query parameter'),
  voice: voiceSchema.optional(),
});

const answerBodySchema = z
  .object({
    CallUUID: z.string().optional(),
  })
  .passthrough();

const dtmfBodySchema = z
  .object({
    Digits: z.string().optional(),
    CallUUID: z.string().optional(),
  })
  .passthrough();

const hangupBodySchema = z
  .object({
    Duration: z.union([z.string(), z.number()]).optional(),
    BillDuration: z.union([z.string(), z.number()]).optional(),
    CallStatus: z.string().optional(),
    HangupCause: z.string().optional(),
    RecordingUrl: z.string().optional(),
    CallUUID: z.string().optional(),
  })
  .passthrough();

function mapHangupStatus(
  plivoStatus: string | undefined,
  currentStatus: CallStatus,
  durationSec: number
): CallStatus {
  const normalized = (plivoStatus ?? '').toLowerCase().trim();
  if (normalized === 'completed' || durationSec > 0 || currentStatus === CallStatus.ANSWERED) {
    return CallStatus.COMPLETED;
  }
  if (normalized === 'no-answer' || normalized === 'busy' || normalized === 'cancel') {
    return CallStatus.NO_ANSWER;
  }
  if (normalized === 'failed') {
    return CallStatus.FAILED;
  }
  return CallStatus.NO_ANSWER;
}

export const plivoRouter = Router();

plivoRouter.use(plivoVerify);

plivoRouter.post(
  '/answer',
  asyncHandler(async (req, res) => {
    const { callId, voice } = callIdQuerySchema.parse(req.query);
    const body = answerBodySchema.parse(req.body ?? {});

    const existing = await prisma.callLog.findUnique({
      where: { id: callId },
      include: { portal: true },
    });
    if (!existing) {
      throw new AppError('CallLog not found', 404, 'CALL_NOT_FOUND');
    }

    await prisma.callLog.update({
      where: { id: callId },
      data: {
        status: CallStatus.ANSWERED,
        plivoCallUuid: body.CallUUID ?? existing.plivoCallUuid,
      },
    });

    const resolvedVoice = voice ?? existing.portal?.defaultVoice;
    console.log(
      `[PlivoWebhook] /answer callId=${callId} callUuid=${body.CallUUID ?? 'n/a'} voice=${resolvedVoice ?? 'default'}`
    );

    const xml = await buildAnswerXml({
      callId: existing.id,
      message: existing.message,
      language: existing.language,
      voice: resolvedVoice,
    });

    res.set('Content-Type', 'text/xml');
    res.status(200).send(xml);
  })
);

plivoRouter.post(
  '/dtmf',
  asyncHandler(async (req, res) => {
    const { callId, voice } = callIdQuerySchema.parse(req.query);
    const body = dtmfBodySchema.parse(req.body ?? {});

    const existing = await prisma.callLog.findUnique({
      where: { id: callId },
      include: { portal: true },
    });
    if (!existing) {
      throw new AppError('CallLog not found', 404, 'CALL_NOT_FOUND');
    }

    const digit = body.Digits?.trim() || null;
    const updatedCallLog = await prisma.callLog.update({
      where: { id: callId },
      data: {
        digitPressed: digit,
        plivoCallUuid: body.CallUUID ?? existing.plivoCallUuid,
      },
    });

    const matchedRule = findDtmfRule(existing.portal?.dtmfActions, digit);
    const resolvedVoice = voice ?? existing.portal?.defaultVoice;

    console.log(
      `[PlivoWebhook] /dtmf callId=${callId} digit=${digit ?? 'none'} action=${matchedRule?.actionType ?? 'DEFAULT'}`
    );

    const xml = await buildDtmfXml(
      existing.language,
      resolvedVoice,
      matchedRule?.spokenReply
    );
    res.set('Content-Type', 'text/xml');
    res.status(200).send(xml);

    // Fire downstream callback asynchronously after XML response is dispatched
    dispatchCallbackAsync(updatedCallLog, {
      portalName: existing.portal?.name,
      matchedRule,
    });
  })
);

plivoRouter.post(
  '/hangup',
  asyncHandler(async (req, res) => {
    const { callId } = callIdQuerySchema.parse(req.query);
    const body = hangupBodySchema.parse(req.body ?? {});

    const existing = await prisma.callLog.findUnique({ where: { id: callId } });
    if (!existing) {
      throw new AppError('CallLog not found', 404, 'CALL_NOT_FOUND');
    }

    const rawDuration = body.BillDuration ?? body.Duration ?? 0;
    const parsedDuration = Number(rawDuration);
    const durationSec = Number.isFinite(parsedDuration) ? Math.max(0, Math.round(parsedDuration)) : 0;
    const status = mapHangupStatus(body.CallStatus, existing.status, durationSec);
    const estimatedCostInr = calculateEstimatedCostInr(durationSec);

    console.log(
      `[PlivoWebhook] /hangup callId=${callId} status=${status} duration=${durationSec}s cost=₹${estimatedCostInr}`
    );

    await prisma.callLog.update({
      where: { id: callId },
      data: {
        status,
        durationSec,
        estimatedCostInr,
        hangupCause: body.HangupCause?.trim() || existing.hangupCause,
        recordingUrl: body.RecordingUrl?.trim() || existing.recordingUrl,
        plivoCallUuid: body.CallUUID ?? existing.plivoCallUuid,
      },
    });

    res.status(200).json({ received: true, callId, status, durationSec, estimatedCostInr });
  })
);
