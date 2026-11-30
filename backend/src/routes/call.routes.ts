/// <reference path="../types/express.d.ts" />
import { Router } from 'express';
import { z } from 'zod';
import { portalAuth } from '../middleware/portalAuth';
import { initiateCall } from '../services/call.service';
import { renderScriptTemplate } from '../services/plivo.service';
import { dtmfActionsArraySchema, voiceSchema } from '../types/portal';
import { AppError, asyncHandler } from '../utils/errors';
import { phoneSchema } from '../utils/phone';

const createCallSchema = z.object({
  phone: phoneSchema,
  message: z.string().trim().min(5, 'Message must be at least 5 characters').max(1500).optional(),
  language: z.string().trim().min(2).max(16).optional(),
  voice: voiceSchema.optional(),
  dtmf_actions: dtmfActionsArraySchema.optional(),
  variables: z.record(z.union([z.string(), z.number(), z.boolean()])).optional(),
  metadata: z.record(z.unknown()).optional(),
  reference_id: z.string().trim().min(1, 'reference_id is required').max(128),
  callback_url: z.string().trim().url('callback_url must be a valid URL').optional(),
  idempotency_key: z.string().trim().min(1).max(128).optional(),
});

export const callRouter = Router();

callRouter.use(portalAuth);

callRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const portal = req.portal;
    if (!portal) {
      throw new AppError('Portal context missing', 401, 'UNAUTHORIZED');
    }

    const input = createCallSchema.parse(req.body);
    const resolvedCallbackUrl = input.callback_url ?? portal.defaultCallbackUrl;
    const rawMessage = input.message ?? portal.defaultScript;

    if (!rawMessage || rawMessage.trim().length < 5) {
      throw new AppError(
        'message is required when portal has no defaultScript',
        400,
        'MISSING_MESSAGE'
      );
    }

    const resolvedMessage = input.variables
      ? renderScriptTemplate(rawMessage, input.variables)
      : rawMessage.trim();

    if (resolvedMessage.length < 5) {
      throw new AppError(
        'Rendered script message must be at least 5 characters',
        400,
        'MISSING_MESSAGE'
      );
    }

    if (!resolvedCallbackUrl) {
      throw new AppError(
        'callback_url is required when portal has no defaultCallbackUrl',
        400,
        'MISSING_CALLBACK_URL'
      );
    }

    const enforcePortalVoice =
      (portal as { enforcePortalVoice?: boolean }).enforcePortalVoice ?? false;
    const resolvedVoice = enforcePortalVoice
      ? portal.defaultVoice
      : (input.voice ?? portal.defaultVoice);

    const { callLog, deduplicated } = await initiateCall({
      portalId: portal.id,
      phone: input.phone,
      message: resolvedMessage,
      language: input.language ?? portal.defaultLanguage ?? 'en-IN',
      voice: resolvedVoice,
      dtmfActions: input.dtmf_actions,
      variables: input.variables,
      metadata: input.metadata,
      referenceId: input.reference_id,
      callbackUrl: resolvedCallbackUrl,
      idempotencyKey: input.idempotency_key,
    });

    res.status(deduplicated ? 200 : 201).json({
      id: callLog.id,
      portalId: callLog.portalId,
      referenceId: callLog.referenceId,
      phone: callLog.phone,
      language: callLog.language,
      status: callLog.status,
      plivoRequestUuid: callLog.plivoRequestUuid,
      deduplicated,
      createdAt: callLog.createdAt,
    });
  })
);
