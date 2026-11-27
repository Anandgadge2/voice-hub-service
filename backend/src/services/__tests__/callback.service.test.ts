import { CallStatus, type CallLog } from '@prisma/client';
import axios from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../../config/prisma';
import { dispatchCallback } from '../callback.service';

vi.mock('axios', () => {
  return {
    default: {
      post: vi.fn(),
      isAxiosError: vi.fn((err: unknown) => Boolean((err as { isAxiosError?: boolean })?.isAxiosError)),
    },
  };
});

vi.mock('../../config/prisma', () => ({
  prisma: {
    webhookDelivery: {
      create: vi.fn(),
    },
  },
}));

describe('callback.service', () => {
  const sampleCallLog: CallLog = {
    id: '22222222-2222-4222-8222-222222222222',
    portalId: '33333333-3333-4333-8333-333333333333',
    referenceId: '65f0c1e8a1b2c3d4e5f60789',
    idempotencyKey: null,
    phone: '+919876543210',
    message: 'Test message',
    language: 'en-IN',
    callbackUrl: 'https://portal.example.com/api/voice-callback',
    plivoRequestUuid: 'req-123',
    plivoCallUuid: 'call-123',
    digitPressed: '1',
    durationSec: 25,
    estimatedCostInr: 0.38,
    status: CallStatus.ANSWERED,
    hangupCause: null,
    recordingUrl: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:01:00Z'),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('posts callback via axios with 5000ms timeout and logs successful delivery', async () => {
    vi.mocked(axios.post).mockResolvedValueOnce({
      status: 200,
      data: { ok: true },
    });
    vi.mocked(prisma.webhookDelivery.create).mockResolvedValueOnce({
      id: 'deliv-1',
      callLogId: sampleCallLog.id,
      targetUrl: sampleCallLog.callbackUrl,
      payload: {},
      httpStatus: 200,
      responseBody: '{"ok":true}',
      success: true,
      attempts: 1,
      createdAt: new Date(),
    });

    const delivery = await dispatchCallback(sampleCallLog, 1);

    expect(axios.post).toHaveBeenCalledWith(
      sampleCallLog.callbackUrl,
      expect.objectContaining({
        event: 'call.dtmf',
        callId: sampleCallLog.id,
        referenceId: sampleCallLog.referenceId,
        digitPressed: '1',
      }),
      expect.objectContaining({ timeout: 5000 })
    );
    expect(prisma.webhookDelivery.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          callLogId: sampleCallLog.id,
          httpStatus: 200,
          success: true,
          attempts: 1,
        }),
      })
    );
    expect(delivery.success).toBe(true);
  });

  it('records failed delivery when downstream webhook throws network error', async () => {
    vi.mocked(axios.post).mockRejectedValueOnce(new Error('ETIMEDOUT'));
    vi.mocked(prisma.webhookDelivery.create).mockResolvedValueOnce({
      id: 'deliv-2',
      callLogId: sampleCallLog.id,
      targetUrl: sampleCallLog.callbackUrl,
      payload: {},
      httpStatus: null,
      responseBody: 'ETIMEDOUT',
      success: false,
      attempts: 2,
      createdAt: new Date(),
    });

    const delivery = await dispatchCallback(sampleCallLog, 2);

    expect(prisma.webhookDelivery.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          httpStatus: null,
          responseBody: 'ETIMEDOUT',
          success: false,
          attempts: 2,
        }),
      })
    );
    expect(delivery.success).toBe(false);
  });
});
