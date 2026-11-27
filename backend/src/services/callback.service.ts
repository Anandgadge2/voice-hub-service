import axios from 'axios';
import crypto from 'node:crypto';
import type { CallLog, Prisma, WebhookDelivery } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { DtmfActionRule } from '../types/portal';

export type CallbackEventType = 'call.dtmf' | 'call.missed';

export interface CallbackDispatchOptions {
  event?: CallbackEventType;
  portalName?: string;
  callbackSecret?: string | null;
  matchedRule?: DtmfActionRule;
}

export interface PortalCallbackPayload {
  event: CallbackEventType;
  callId: string;
  referenceId: string;
  portalId: string;
  portalName: string | null;
  phone: string;
  digitPressed: string | null;
  actionType: string | null;
  actionLabel: string | null;
  actionKey: string | null;
  actionPayload: Record<string, unknown> | null;
  variables: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
  status: string;
  hangupCause: string | null;
  plivoCallUuid: string | null;
  timestamp: string;
}

export function signCallbackBody(rawBody: string, secret: string): string {
  return `sha256=${crypto.createHmac('sha256', secret).update(rawBody).digest('hex')}`;
}

function asObjectRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function buildPayload(
  callLog: CallLog,
  options?: CallbackDispatchOptions
): PortalCallbackPayload {
  const event = options?.event ?? 'call.dtmf';
  return {
    event,
    callId: callLog.id,
    referenceId: callLog.referenceId,
    portalId: callLog.portalId,
    portalName: options?.portalName ?? null,
    phone: callLog.phone,
    digitPressed: callLog.digitPressed,
    actionType: options?.matchedRule?.actionType ?? null,
    actionLabel: options?.matchedRule?.label ?? null,
    actionKey: options?.matchedRule?.actionKey?.trim() || null,
    actionPayload: asObjectRecord(options?.matchedRule?.callbackPayload),
    variables: asObjectRecord((callLog as CallLog & { variables?: unknown }).variables),
    metadata: asObjectRecord((callLog as CallLog & { metadata?: unknown }).metadata),
    status: callLog.status,
    hangupCause: callLog.hangupCause ?? null,
    plivoCallUuid: callLog.plivoCallUuid,
    timestamp: new Date().toISOString(),
  };
}

function stringifyResponseBody(data: unknown): string | null {
  if (data === undefined || data === null) {
    return null;
  }
  if (typeof data === 'string') {
    return data.slice(0, 4000);
  }
  try {
    return JSON.stringify(data).slice(0, 4000);
  } catch {
    return String(data).slice(0, 4000);
  }
}

export async function dispatchCallback(
  callLog: CallLog,
  attempts = 1,
  options?: CallbackDispatchOptions
): Promise<WebhookDelivery> {
  const targetUrl = options?.matchedRule?.targetUrl?.trim() || callLog.callbackUrl;
  const payload = buildPayload(callLog, options);
  const rawBody = JSON.stringify(payload);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-VoiceHub-Event': payload.event,
    'X-VoiceHub-Call-Id': callLog.id,
  };
  if (options?.callbackSecret) {
    headers['X-VoiceHub-Signature'] = signCallbackBody(rawBody, options.callbackSecret);
  }

  let httpStatus: number | null = null;
  let responseBody: string | null = null;
  let success = false;

  try {
    const response = await axios.post(targetUrl, payload, {
      timeout: 5000,
      headers,
      transformRequest: [() => rawBody],
      validateStatus: () => true,
    });
    httpStatus = response.status;
    responseBody = stringifyResponseBody(response.data);
    success = response.status >= 200 && response.status < 300;
    console.log(
      `[Callback] POST ${targetUrl} callId=${callLog.id} event=${payload.event} action=${payload.actionType ?? 'DEFAULT'} status=${httpStatus} success=${success}`
    );
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      httpStatus = error.response?.status ?? null;
      responseBody = stringifyResponseBody(error.response?.data ?? error.message);
    } else {
      responseBody = error instanceof Error ? error.message : 'Unknown callback dispatch error';
    }
    success = false;
    console.error(
      `[Callback] Failed POST ${targetUrl} callId=${callLog.id}: ${responseBody ?? 'error'}`
    );
  }

  return prisma.webhookDelivery.create({
    data: {
      callLogId: callLog.id,
      targetUrl,
      payload: payload as unknown as Prisma.InputJsonValue,
      httpStatus,
      responseBody,
      success,
      attempts,
    },
  });
}

function registerBackgroundTask(promise: Promise<unknown>): void {
  const ctxSymbol = Symbol.for('@vercel/request-context');
  const store = globalThis as Record<
    symbol,
    { get?: () => { waitUntil?: (task: Promise<unknown>) => void } } | undefined
  >;
  const waitUntil = store[ctxSymbol]?.get?.()?.waitUntil;
  if (typeof waitUntil === 'function') {
    waitUntil(promise);
  }
}

export function dispatchCallbackAsync(
  callLog: CallLog,
  options?: CallbackDispatchOptions
): void {
  const run = () => {
    const task = dispatchCallback(callLog, 1, options).catch((error: unknown) => {
      console.error(`[CallbackService] Async dispatch failed for call ${callLog.id}:`, error);
    });
    registerBackgroundTask(task);
  };

  if (process.env.VERCEL === '1') {
    run();
    return;
  }

  setImmediate(run);
}
