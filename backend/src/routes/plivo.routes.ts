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
  renderScriptTemplate,
} from '../services/plivo.service';
import { findDtmfRule, parseDtmfActions, voiceSchema } from '../types/portal';
import { AppError, asyncHandler } from '../utils/errors';

const callIdQuerySchema = z.object({
  callId: z.string().uuid('Invalid callId query parameter'),
  voice: voiceSchema.optional(),
  attempt: z.coerce.number().int().min(1).max(5).optional().default(1),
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

    const resolvedVoice =
      voice ??
      (existing as { voice?: string | null }).voice ??
      existing.portal?.defaultVoice;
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
    const { callId, voice, attempt } = callIdQuerySchema.parse(req.query);
    const body = dtmfBodySchema.parse(req.body ?? {});

    const existing = await prisma.callLog.findUnique({
      where: { id: callId },
      include: { portal: true },
    });
    if (!existing) {
      throw new AppError('CallLog not found', 404, 'CALL_NOT_FOUND');
    }

    const digit = body.Digits?.trim() || null;
    const callRules = parseDtmfActions((existing as { dtmfActions?: unknown }).dtmfActions);
    const portalRules =
      callRules.length > 0 ? callRules : parseDtmfActions(existing.portal?.dtmfActions);
    const matchedRule = findDtmfRule(portalRules, digit);
    const resolvedVoice =
      voice ??
      (existing as { voice?: string | null }).voice ??
      existing.portal?.defaultVoice;

    // If portal has configured rules and caller pressed an unmapped digit, re-prompt once
    if (portalRules.length > 0 && !matchedRule) {
      if (attempt < 2) {
        const retryXml = await buildAnswerXml({
          callId: existing.id,
          message: existing.message,
          language: existing.language,
          voice: resolvedVoice ?? undefined,
          promptPrefix: 'Invalid selection.',
          attempt: attempt + 1,
        });
        res.set('Content-Type', 'text/xml');
        res.status(200).send(retryXml);
        return;
      }

      const goodbyeXml = await buildDtmfXml(
        existing.language,
        resolvedVoice ?? undefined,
        'Invalid selection. Goodbye.'
      );
      res.set('Content-Type', 'text/xml');
      res.status(200).send(goodbyeXml);
      return;
    }

    // REPEAT action replays the prompt and waits for another digit without calling downstream portal
    if (matchedRule?.actionType === 'REPEAT') {
      const repeatXml = await buildAnswerXml({
        callId: existing.id,
        message: existing.message,
        language: existing.language,
        voice: resolvedVoice ?? undefined,
        attempt: Math.min(attempt + 1, 5),
      });
      res.set('Content-Type', 'text/xml');
      res.status(200).send(repeatXml);
      return;
    }

    const updatedCallLog = await prisma.callLog.update({
      where: { id: callId },
      data: {
        digitPressed: digit,
        plivoCallUuid: body.CallUUID ?? existing.plivoCallUuid,
      },
    });

    const renderedReply = matchedRule?.spokenReply
      ? renderScriptTemplate(
          matchedRule.spokenReply,
          (existing as { variables?: Record<string, unknown> | null }).variables
        )
      : undefined;

    console.log(
      `[PlivoWebhook] /dtmf callId=${callId} digit=${digit ?? 'none'} action=${matchedRule?.actionType ?? 'DEFAULT'}`
    );

    const xml = await buildDtmfXml(
      existing.language,
      resolvedVoice ?? undefined,
      renderedReply
    );
    res.set('Content-Type', 'text/xml');
    res.status(200).send(xml);

    // Fire downstream callback asynchronously after XML response is dispatched
    if (matchedRule?.fireWebhook !== false) {
      dispatchCallbackAsync(updatedCallLog, {
        event: 'call.dtmf',
        portalName: existing.portal?.name,
        callbackSecret: (existing.portal as { callbackSecret?: string | null } | null)
          ?.callbackSecret,
        matchedRule,
      });
    }
  })
);

plivoRouter.post(
  '/hangup',
  asyncHandler(async (req, res) => {
    const { callId } = callIdQuerySchema.parse(req.query);
    const body = hangupBodySchema.parse(req.body ?? {});

    const existing = await prisma.callLog.findUnique({
      where: { id: callId },
      include: { portal: true },
    });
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

    const updatedCallLog = await prisma.callLog.update({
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

    const isMissed = status === CallStatus.NO_ANSWER || status === CallStatus.FAILED;
    const portalFallbackEnabled =
      (existing.portal as { fallbackOnMissed?: boolean } | null)?.fallbackOnMissed ?? true;
    if (isMissed && !updatedCallLog.digitPressed && portalFallbackEnabled) {
      dispatchCallbackAsync(updatedCallLog, {
        event: 'call.missed',
        portalName: existing.portal?.name,
        callbackSecret: (existing.portal as { callbackSecret?: string | null } | null)
          ?.callbackSecret,
      });
    }
  })
);
