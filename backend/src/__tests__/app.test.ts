import { CallStatus } from '@prisma/client';
import axios from 'axios';
import crypto from 'node:crypto';
import http from 'node:http';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetEnvCache } from '../config/env';

const mockState = vi.hoisted(() => ({
  portal: {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    name: 'grievance',
    apiKey: 'vh_live_grievance_test_key',
    callbackSecret: 'vh_whsec_test_secret',
    defaultCallbackUrl: 'https://grievance.example.com/api/voice-callback',
    defaultLanguage: 'en-IN',
    defaultVoice: 'Polly.Aditi',
    defaultScript: 'New grievance from {{citizenName}}. Press 1 to acknowledge or 9 to repeat.',
    fallbackOnMissed: true,
    enforcePortalVoice: true,
    dtmfActions: [
      {
        digit: '1',
        label: 'Send WhatsApp Details',
        actionType: 'WHATSAPP_DISPATCH',
        actionKey: 'acknowledge_and_resend_whatsapp',
        spokenReply: 'Thank you. Grievance details have been sent to your WhatsApp.',
        targetUrl: '',
        fireWebhook: true,
      },
      {
        digit: '9',
        label: 'Repeat',
        actionType: 'REPEAT',
        actionKey: 'repeat_prompt',
        spokenReply: 'Repeating.',
        targetUrl: '',
        fireWebhook: false,
      },
    ],
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00Z'),
  },
  callLog: {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    portalId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    referenceId: '65f0c1e8a1b2c3d4e5f60789',
    idempotencyKey: 'idem-1',
    phone: '+919876543210',
    message: 'New grievance received from Prabhu Das',
    language: 'en-IN',
    voice: 'Polly.Aditi',
    variables: { citizenName: 'Prabhu Das' },
    metadata: { companyId: 'comp-1' },
    callbackUrl: 'https://grievance.example.com/api/voice-callback',
    plivoRequestUuid: 'req-uuid-1',
    plivoCallUuid: null as string | null,
    digitPressed: null as string | null,
    durationSec: 0,
    estimatedCostInr: 0,
    status: 'QUEUED' as CallStatus,
    hangupCause: null as string | null,
    recordingUrl: null as string | null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  },
}));

vi.mock('../config/prisma', () => ({
  prisma: {
    $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
    $disconnect: vi.fn().mockResolvedValue(undefined),
    portal: {
      findUnique: vi.fn(async ({ where }: { where: { apiKey?: string; id?: string } }) => {
        if (where.apiKey === mockState.portal.apiKey || where.id === mockState.portal.id) {
          return mockState.portal;
        }
        return null;
      }),
      findMany: vi.fn().mockResolvedValue([mockState.portal]),
    },
    callLog: {
      findUnique: vi.fn(async ({ where, include }: { where: { id?: string; idempotencyKey?: string }; include?: { portal?: boolean } }) => {
        if (where.id === mockState.callLog.id) {
          return include?.portal ? { ...mockState.callLog, portal: mockState.portal } : mockState.callLog;
        }
        if (where.idempotencyKey === 'idem-existing') {
          return mockState.callLog;
        }
        return null;
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        ...mockState.callLog,
        ...data,
        id: mockState.callLog.id,
      })),
      update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        ...mockState.callLog,
        ...data,
      })),
      groupBy: vi.fn().mockResolvedValue([]),
      aggregate: vi.fn().mockResolvedValue({
        _count: { _all: 1 },
        _sum: { durationSec: 45, estimatedCostInr: 0.38 },
      }),
      count: vi.fn().mockResolvedValue(1),
      findMany: vi.fn().mockResolvedValue([]),
    },
    webhookDelivery: {
      create: vi.fn().mockResolvedValue({ id: 'wd-1', success: true }),
    },
  },
}));

vi.mock('../config/plivo', () => ({
  getPlivoClient: () => ({
    calls: {
      create: vi.fn().mockResolvedValue({ requestUuid: 'req-uuid-1' }),
    },
  }),
}));

vi.mock('../services/callback.service', () => ({
  dispatchCallback: vi.fn().mockResolvedValue({ id: 'wd-1', success: true }),
  dispatchCallbackAsync: vi.fn(),
}));

import { createApp } from '../app';

describe('Voice Hub Express App', () => {
  const originalEnv = { ...process.env };
  let server: http.Server;
  let baseUrl = '';

  beforeAll(async () => {
    process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/voicehub';
    process.env.PLIVO_AUTH_ID = 'MA1234567890';
    process.env.PLIVO_AUTH_TOKEN = 'test-auth-token';
    process.env.PLIVO_FROM_NUMBER = '+918012345678';
    process.env.ADMIN_API_KEY = 'vh_admin_test_key_1234';
    process.env.BASE_URL = 'https://voice.example.com';
    process.env.CORS_ORIGINS = 'http://localhost:3000,https://voice-frontend-pugarch.vercel.app/';
    process.env.NODE_ENV = 'test';
    process.env.SKIP_PLIVO_SIGNATURE = 'true';
    resetEnvCache();

    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind test server');
    }
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    process.env = { ...originalEnv };
    resetEnvCache();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NODE_ENV = 'test';
    process.env.SKIP_PLIVO_SIGNATURE = 'true';
    resetEnvCache();
  });

  afterEach(() => {
    process.env.NODE_ENV = 'test';
    process.env.SKIP_PLIVO_SIGNATURE = 'true';
    resetEnvCache();
  });

  it('GET / returns service metadata', async () => {
    const res = await axios.get(`${baseUrl}/`);
    expect(res.status).toBe(200);
    expect(res.data).toMatchObject({
      service: 'voice-hub-backend',
      status: 'ok',
      health: '/health',
    });
  });

  it('GET /health returns ok + db connected', async () => {
    const res = await axios.get(`${baseUrl}/health`);
    expect(res.status).toBe(200);
    expect(res.data).toMatchObject({ status: 'ok', db: 'connected' });
  });

  it('POST /api/v1/calls rejects missing x-api-key and validates phone format', async () => {
    const unauth = await axios.post(
      `${baseUrl}/api/v1/calls`,
      {},
      { validateStatus: () => true }
    );
    expect(unauth.status).toBe(401);

    const invalid = await axios.post(
      `${baseUrl}/api/v1/calls`,
      {
        phone: '9876543210',
        message: 'Hello test',
        reference_id: '123',
      },
      {
        headers: { 'x-api-key': mockState.portal.apiKey },
        validateStatus: () => true,
      }
    );
    expect(invalid.status).toBe(400);

    const elevenDigitIndia = await axios.post(
      `${baseUrl}/api/v1/calls`,
      {
        phone: '+9199356150561',
        message: 'Hello test',
        reference_id: '123',
      },
      {
        headers: { 'x-api-key': mockState.portal.apiKey },
        validateStatus: () => true,
      }
    );
    expect(elevenDigitIndia.status).toBe(400);
  });

  it('POST /api/v1/calls creates call and deduplicates idempotency_key', async () => {
    const created = await axios.post(
      `${baseUrl}/api/v1/calls`,
      {
        phone: '+919876543210',
        message: 'New grievance received from Prabhu Das',
        language: 'en-IN',
        reference_id: '65f0c1e8a1b2c3d4e5f60789',
        idempotency_key: 'idem-new',
      },
      { headers: { 'x-api-key': mockState.portal.apiKey } }
    );
    expect(created.status).toBe(201);
    expect(created.data.deduplicated).toBe(false);

    const dedup = await axios.post(
      `${baseUrl}/api/v1/calls`,
      {
        phone: '+919876543210',
        message: 'New grievance received from Prabhu Das',
        reference_id: '65f0c1e8a1b2c3d4e5f60789',
        idempotency_key: 'idem-existing',
      },
      { headers: { 'x-api-key': mockState.portal.apiKey } }
    );
    expect(dedup.status).toBe(200);
    expect(dedup.data.deduplicated).toBe(true);
  });

  it('POST /api/v1/calls enforces portal.defaultVoice when enforcePortalVoice is enabled', async () => {
    const prevVoice = mockState.portal.defaultVoice;
    const prevEnforce = mockState.portal.enforcePortalVoice;
    try {
      mockState.portal.defaultVoice = 'MAN';
      mockState.portal.enforcePortalVoice = true;

      const enforcedRes = await axios.post(
        `${baseUrl}/api/v1/calls`,
        {
          phone: '+919876543210',
          message: 'New grievance received from Prabhu Das',
          voice: 'Polly.Aditi',
          reference_id: '65f0c1e8a1b2c3d4e5f60789',
        },
        { headers: { 'x-api-key': mockState.portal.apiKey } }
      );
      expect(enforcedRes.status).toBe(201);
      const { prisma } = await import('../config/prisma');
      const createCalls = vi.mocked(prisma.callLog.create).mock.calls;
      const lastCreateArg = createCalls[createCalls.length - 1]?.[0] as {
        data?: { voice?: string };
      };
      expect(lastCreateArg?.data?.voice).toBe('MAN');

      mockState.portal.enforcePortalVoice = false;
      const overrideRes = await axios.post(
        `${baseUrl}/api/v1/calls`,
        {
          phone: '+919876543210',
          message: 'New grievance received from Prabhu Das',
          voice: 'Polly.Raveena',
          reference_id: '65f0c1e8a1b2c3d4e5f60789',
        },
        { headers: { 'x-api-key': mockState.portal.apiKey } }
      );
      expect(overrideRes.status).toBe(201);
      const createCalls2 = vi.mocked(prisma.callLog.create).mock.calls;
      const lastCreateArg2 = createCalls2[createCalls2.length - 1]?.[0] as {
        data?: { voice?: string };
      };
      expect(lastCreateArg2?.data?.voice).toBe('Polly.Raveena');
    } finally {
      mockState.portal.defaultVoice = prevVoice;
      mockState.portal.enforcePortalVoice = prevEnforce;
    }
  });

  it('uses per-call dtmf_actions over portal.dtmfActions when provided', async () => {
    const customRules = [
      {
        digit: '1',
        label: 'Company Custom Email Dispatch',
        actionType: 'EMAIL_DISPATCH' as const,
        actionKey: 'company_custom_email',
        spokenReply: 'Custom company reply spoken back.',
        fireWebhook: true,
      },
    ];

    const created = await axios.post(
      `${baseUrl}/api/v1/calls`,
      {
        phone: '+919876543210',
        message: 'Company custom call script.',
        dtmf_actions: customRules,
        reference_id: 'cmp-ref-1',
      },
      { headers: { 'x-api-key': mockState.portal.apiKey } }
    );
    expect(created.status).toBe(201);

    const prevCallRules = (mockState.callLog as { dtmfActions?: unknown }).dtmfActions;
    try {
      (mockState.callLog as { dtmfActions?: unknown }).dtmfActions = customRules;
      const dtmfRes = await axios.post(
        `${baseUrl}/webhooks/plivo/dtmf?callId=${mockState.callLog.id}`,
        { Digits: '1', CallUUID: 'plivo-call-uuid-1' }
      );
      expect(dtmfRes.status).toBe(200);
      expect(dtmfRes.data).toContain('Custom company reply spoken back.');
    } finally {
      (mockState.callLog as { dtmfActions?: unknown }).dtmfActions = prevCallRules;
    }
  });

  it('Plivo /answer, /dtmf, and /hangup endpoints follow XML & cost contract', async () => {
    const answerRes = await axios.post(
      `${baseUrl}/webhooks/plivo/answer?callId=${mockState.callLog.id}`,
      { CallUUID: 'plivo-call-uuid-1' }
    );
    expect(answerRes.status).toBe(200);
    expect(answerRes.headers['content-type']).toContain('text/xml');
    expect(answerRes.data).toContain('<GetInput');
    expect(answerRes.data).toContain('<Speak language="en-IN" voice="Polly.Aditi">');

    const dtmfRes = await axios.post(
      `${baseUrl}/webhooks/plivo/dtmf?callId=${mockState.callLog.id}`,
      { Digits: '1', CallUUID: 'plivo-call-uuid-1' }
    );
    expect(dtmfRes.status).toBe(200);
    expect(dtmfRes.headers['content-type']).toContain('text/xml');
    expect(dtmfRes.data).toContain('Thank you. Grievance details have been sent to your WhatsApp.');

    const hangupRes = await axios.post(
      `${baseUrl}/webhooks/plivo/hangup?callId=${mockState.callLog.id}`,
      { BillDuration: '75', CallStatus: 'completed', HangupCause: 'NORMAL_CLEARING' }
    );
    expect(hangupRes.status).toBe(200);
    expect(hangupRes.data).toMatchObject({
      status: 'COMPLETED',
      durationSec: 75,
      estimatedCostInr: 0.76,
    });

    const repeatRes = await axios.post(
      `${baseUrl}/webhooks/plivo/dtmf?callId=${mockState.callLog.id}`,
      { Digits: '9', CallUUID: 'plivo-call-uuid-1' }
    );
    expect(repeatRes.status).toBe(200);
    expect(repeatRes.data).toContain('<GetInput');

    const invalidRes = await axios.post(
      `${baseUrl}/webhooks/plivo/dtmf?callId=${mockState.callLog.id}`,
      { Digits: '5', CallUUID: 'plivo-call-uuid-1' }
    );
    expect(invalidRes.status).toBe(200);
    expect(invalidRes.data).toContain('Invalid selection.');
    expect(invalidRes.data).toContain('<GetInput');
  });

  it('Plivo webhook requires signature in production even if SKIP_PLIVO_SIGNATURE=true', async () => {
    process.env.NODE_ENV = 'production';
    process.env.SKIP_PLIVO_SIGNATURE = 'true';
    resetEnvCache();

    const res = await axios.post(
      `${baseUrl}/webhooks/plivo/answer?callId=${mockState.callLog.id}`,
      { CallUUID: 'plivo-call-uuid-1' },
      { validateStatus: () => true }
    );
    expect(res.status).toBe(401);

    const nonce = '1795768000000';
    const signedUrl = `https://voice.example.com/webhooks/plivo/answer?callId=${mockState.callLog.id}`;
    const signatureBase = `${signedUrl}.CallUUIDplivo-call-uuid-1.${nonce}`;
    const signature = crypto
      .createHmac('sha256', 'test-auth-token')
      .update(signatureBase)
      .digest('base64');

    const signedRes = await axios.post(
      `${baseUrl}/webhooks/plivo/answer?callId=${mockState.callLog.id}`,
      { CallUUID: 'plivo-call-uuid-1' },
      {
        headers: {
          'x-plivo-signature-v3': signature,
          'x-plivo-signature-v3-nonce': nonce,
        },
      }
    );
    expect(signedRes.status).toBe(200);
    expect(signedRes.data).toContain('<GetInput');
  });

  it('Admin /stats enforces x-admin-key', async () => {
    const unauth = await axios.get(`${baseUrl}/api/admin/stats`, {
      validateStatus: () => true,
    });
    expect(unauth.status).toBe(401);

    const ok = await axios.get(`${baseUrl}/api/admin/stats`, {
      headers: { 'x-admin-key': 'vh_admin_test_key_1234' },
    });
    expect(ok.status).toBe(200);
    expect(ok.data).toHaveProperty('totalCalls');
  });

  it('CORS allows configured Vercel origin and rejects unknown origins', async () => {
    const allowedOrigin = 'https://voice-frontend-pugarch.vercel.app';
    const preflight = await axios.options(`${baseUrl}/api/admin/stats`, {
      headers: {
        Origin: allowedOrigin,
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'Content-Type,x-admin-key',
      },
      validateStatus: () => true,
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers['access-control-allow-origin']).toBe(allowedOrigin);
    expect(preflight.headers['access-control-allow-credentials']).toBe('true');

    const disallowed = await axios.get(`${baseUrl}/health`, {
      headers: { Origin: 'https://evil.example.com' },
      validateStatus: () => true,
    });
    expect(disallowed.status).toBe(200);
    expect(disallowed.headers['access-control-allow-origin']).toBeUndefined();
  });
});
