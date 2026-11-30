import { CallStatus, type Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { adminAuth } from '../middleware/adminAuth';
import {
  generatePortalApiKey,
  generatePortalCallbackSecret,
  getAdminStats,
  listAdminCalls,
} from '../services/admin.service';
import { initiateCall } from '../services/call.service';
import { dispatchCallback } from '../services/callback.service';
import { renderScriptTemplate } from '../services/plivo.service';
import { dtmfActionsArraySchema, findDtmfRule, voiceSchema } from '../types/portal';
import { AppError, asyncHandler } from '../utils/errors';
import { phoneSchema } from '../utils/phone';
import { settingsRouter } from './settings.routes';

const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid UUID parameter'),
});

const listCallsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().optional(),
  portalId: z.string().uuid().optional(),
  status: z.nativeEnum(CallStatus).optional(),
  digitPressed: z.string().trim().max(8).optional(),
});

const createPortalSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9_-]+$/i, 'Portal name may contain letters, numbers, hyphens, and underscores'),
  defaultCallbackUrl: z.string().trim().url().optional().nullable(),
  defaultLanguage: z.string().trim().min(2).max(16).optional().default('en-IN'),
  defaultVoice: voiceSchema.optional().default('Polly.Aditi'),
  defaultScript: z.string().trim().max(1500).optional().nullable(),
  dtmfActions: dtmfActionsArraySchema.optional().default([]),
  fallbackOnMissed: z.boolean().optional().default(true),
  enforcePortalVoice: z.boolean().optional().default(true),
  isActive: z.boolean().optional().default(true),
});

const updatePortalSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9_-]+$/i)
    .optional(),
  defaultCallbackUrl: z.string().trim().url().optional().or(z.literal('')).nullable(),
  defaultLanguage: z.string().trim().min(2).max(16).optional(),
  defaultVoice: voiceSchema.optional(),
  defaultScript: z.string().trim().max(1500).optional().nullable(),
  dtmfActions: dtmfActionsArraySchema.optional(),
  fallbackOnMissed: z.boolean().optional(),
  enforcePortalVoice: z.boolean().optional(),
  isActive: z.boolean().optional(),
  rotateKey: z.boolean().optional(),
  rotateCallbackSecret: z.boolean().optional(),
});

const testCallSchema = z.object({
  portalId: z.string().uuid('Valid portalId is required'),
  phone: phoneSchema,
  message: z.string().trim().min(5).max(1500),
  language: z.string().trim().min(2).max(16).optional(),
  voice: voiceSchema.optional(),
  variables: z.record(z.union([z.string(), z.number(), z.boolean()])).optional(),
  metadata: z.record(z.unknown()).optional(),
  referenceId: z.string().trim().min(1).max(128).default(`test-${Date.now()}`),
  callbackUrl: z.string().trim().url('Valid callbackUrl is required'),
});

export const adminRouter = Router();

adminRouter.use(adminAuth);
adminRouter.use('/settings', settingsRouter);

adminRouter.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const stats = await getAdminStats();
    res.status(200).json(stats);
  })
);

adminRouter.get(
  '/calls',
  asyncHandler(async (req, res) => {
    const query = listCallsQuerySchema.parse(req.query);
    const result = await listAdminCalls(query);
    res.status(200).json(result);
  })
);

adminRouter.get(
  '/calls/:id',
  asyncHandler(async (req, res) => {
    const { id } = uuidParamSchema.parse(req.params);
    const callLog = await prisma.callLog.findUnique({
      where: { id },
      include: {
        portal: { select: { id: true, name: true } },
        webhookDeliveries: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!callLog) {
      throw new AppError('CallLog not found', 404, 'CALL_NOT_FOUND');
    }
    res.status(200).json(callLog);
  })
);

adminRouter.post(
  '/calls/:id/retry-webhook',
  asyncHandler(async (req, res) => {
    const { id } = uuidParamSchema.parse(req.params);
    const callLog = await prisma.callLog.findUnique({
      where: { id },
      include: {
        portal: true,
        _count: { select: { webhookDeliveries: true } },
      },
    });
    if (!callLog) {
      throw new AppError('CallLog not found', 404, 'CALL_NOT_FOUND');
    }

    const nextAttempt = callLog._count.webhookDeliveries + 1;
    const callRules = (callLog as { dtmfActions?: unknown }).dtmfActions;
    const effectiveRules =
      Array.isArray(callRules) && callRules.length > 0 ? callRules : callLog.portal?.dtmfActions;
    const matchedRule = findDtmfRule(effectiveRules, callLog.digitPressed);
    const delivery = await dispatchCallback(callLog, nextAttempt, {
      event: callLog.digitPressed ? 'call.dtmf' : 'call.missed',
      portalName: callLog.portal?.name,
      callbackSecret: (callLog.portal as { callbackSecret?: string | null } | null)?.callbackSecret,
      matchedRule,
    });
    res.status(200).json(delivery);
  })
);

const listPortalsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  q: z.string().trim().optional(),
});

adminRouter.get(
  '/portals',
  asyncHandler(async (req, res) => {
    const { page, limit, q } = listPortalsQuerySchema.parse(req.query);
    const where: Prisma.PortalWhereInput = q
      ? { name: { contains: q, mode: 'insensitive' } }
      : {};

    if (page !== undefined || limit !== undefined) {
      const effectivePage = page ?? 1;
      const effectiveLimit = limit ?? 10;
      const skip = (effectivePage - 1) * effectiveLimit;

      const [items, total] = await Promise.all([
        prisma.portal.findMany({
          where,
          orderBy: { createdAt: 'asc' },
          skip,
          take: effectiveLimit,
          include: {
            _count: { select: { callLogs: true } },
          },
        }),
        prisma.portal.count({ where }),
      ]);

      res.status(200).json({
        items,
        pagination: {
          page: effectivePage,
          limit: effectiveLimit,
          total,
          totalPages: Math.max(1, Math.ceil(total / effectiveLimit)),
        },
      });
      return;
    }

    const portals = await prisma.portal.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      include: {
        _count: { select: { callLogs: true } },
      },
    });
    res.status(200).json({ items: portals });
  })
);

adminRouter.post(
  '/portals',
  asyncHandler(async (req, res) => {
    const input = createPortalSchema.parse(req.body);
    const portal = await prisma.portal.create({
      data: {
        name: input.name.toLowerCase(),
        apiKey: generatePortalApiKey(input.name),
        callbackSecret: generatePortalCallbackSecret(),
        defaultCallbackUrl: input.defaultCallbackUrl ?? null,
        defaultLanguage: input.defaultLanguage,
        defaultVoice: input.defaultVoice,
        defaultScript: input.defaultScript ?? null,
        dtmfActions: input.dtmfActions as unknown as Prisma.InputJsonValue,
        fallbackOnMissed: input.fallbackOnMissed,
        enforcePortalVoice: input.enforcePortalVoice,
        isActive: input.isActive,
      },
      include: { _count: { select: { callLogs: true } } },
    });
    res.status(201).json(portal);
  })
);

adminRouter.patch(
  '/portals/:id',
  asyncHandler(async (req, res) => {
    const { id } = uuidParamSchema.parse(req.params);
    const input = updatePortalSchema.parse(req.body);

    const existing = await prisma.portal.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Portal not found', 404, 'PORTAL_NOT_FOUND');
    }

    const updated = await prisma.portal.update({
      where: { id },
      data: {
        name: input.name ? input.name.toLowerCase() : undefined,
        defaultCallbackUrl:
          input.defaultCallbackUrl === undefined
            ? undefined
            : input.defaultCallbackUrl || null,
        defaultLanguage: input.defaultLanguage,
        defaultVoice: input.defaultVoice,
        defaultScript:
          input.defaultScript === undefined ? undefined : input.defaultScript || null,
        dtmfActions:
          input.dtmfActions === undefined
            ? undefined
            : (input.dtmfActions as unknown as Prisma.InputJsonValue),
        fallbackOnMissed: input.fallbackOnMissed,
        enforcePortalVoice: input.enforcePortalVoice,
        isActive: input.isActive,
        apiKey: input.rotateKey ? generatePortalApiKey(input.name ?? existing.name) : undefined,
        callbackSecret: input.rotateCallbackSecret
          ? generatePortalCallbackSecret()
          : !existing.callbackSecret
            ? generatePortalCallbackSecret()
            : undefined,
      },
      include: { _count: { select: { callLogs: true } } },
    });

    res.status(200).json(updated);
  })
);

adminRouter.post(
  '/test-call',
  asyncHandler(async (req, res) => {
    const input = testCallSchema.parse(req.body);
    const portal = await prisma.portal.findUnique({ where: { id: input.portalId } });
    if (!portal) {
      throw new AppError('Selected portal was not found', 404, 'PORTAL_NOT_FOUND');
    }
    if (!portal.isActive) {
      throw new AppError('Selected portal is inactive', 400, 'PORTAL_INACTIVE');
    }

    const renderedMessage = input.variables
      ? renderScriptTemplate(input.message, input.variables)
      : input.message;

    const { callLog } = await initiateCall({
      portalId: portal.id,
      phone: input.phone,
      message: renderedMessage,
      language: input.language ?? portal.defaultLanguage ?? 'en-IN',
      voice: input.voice ?? portal.defaultVoice,
      variables: input.variables,
      metadata: input.metadata,
      referenceId: input.referenceId,
      callbackUrl: input.callbackUrl,
    });

    res.status(201).json(callLog);
  })
);
