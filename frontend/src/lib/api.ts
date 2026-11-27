import axios from 'axios';
import type { DtmfActionRule } from './voices';

export type CallStatus = 'QUEUED' | 'ANSWERED' | 'COMPLETED' | 'NO_ANSWER' | 'FAILED';

export interface PortalSummary {
  id: string;
  name: string;
}

export interface PortalItem {
  id: string;
  name: string;
  apiKey: string;
  callbackSecret: string | null;
  defaultCallbackUrl: string | null;
  defaultLanguage: string;
  defaultVoice: string;
  defaultScript: string | null;
  dtmfActions: DtmfActionRule[];
  fallbackOnMissed: boolean;
  isActive: boolean;
  createdAt: string;
  _count?: { callLogs: number };
}

export interface WebhookDeliveryItem {
  id: string;
  callLogId: string;
  targetUrl: string;
  payload: Record<string, unknown>;
  httpStatus: number | null;
  responseBody: string | null;
  success: boolean;
  attempts: number;
  createdAt: string;
}

export interface CallLogItem {
  id: string;
  portalId: string;
  portal?: PortalSummary;
  referenceId: string;
  idempotencyKey: string | null;
  phone: string;
  message: string;
  language: string;
  voice?: string | null;
  variables?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
  callbackUrl: string;
  plivoRequestUuid: string | null;
  plivoCallUuid: string | null;
  digitPressed: string | null;
  durationSec: number;
  estimatedCostInr: number;
  status: CallStatus;
  hangupCause: string | null;
  recordingUrl: string | null;
  createdAt: string;
  updatedAt: string;
  webhookDeliveries?: WebhookDeliveryItem[];
}

export interface PortalBreakdownItem {
  portalId: string;
  portalName: string;
  totalCalls: number;
  answeredCalls: number;
  dtmfCalls: number;
  totalDurationSec: number;
  totalCostInr: number;
}

export interface DailyTrendItem {
  date: string;
  totalCalls: number;
  answeredCalls: number;
  dtmfCalls: number;
  costInr: number;
}

export interface StatusBreakdownItem {
  status: string;
  count: number;
}

export interface DigitBreakdownItem {
  digit: string;
  count: number;
}

export interface WebhookStatsSummary {
  totalDeliveries: number;
  successDeliveries: number;
  successRatePct: number;
}

export interface AdminStats {
  totalCalls: number;
  answeredCalls: number;
  answerRatePct: number;
  dtmfCalls: number;
  keypadActionPct: number;
  totalDurationSec: number;
  totalMinutes: number;
  totalCostInr: number;
  portalBreakdown: PortalBreakdownItem[];
  dailyTrend?: DailyTrendItem[];
  statusBreakdown?: StatusBreakdownItem[];
  digitBreakdown?: DigitBreakdownItem[];
  webhookStats?: WebhookStatsSummary;
}

export interface PaginatedCallsResponse {
  items: CallLogItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface RuntimeSettings {
  plivoAuthId: string;
  plivoAuthToken: string;
  plivoFromNumber: string;
  plivoTtsVoice: string;
  skipPlivoSignature: boolean;
  adminApiKey: string;
  baseUrl: string;
  corsOrigins: string;
  storageProvider: 'cloudinary' | 'gcp';
  cloudinaryCloudName: string;
  cloudinaryApiKey: string;
  cloudinaryApiSecret: string;
  gcpProjectId: string;
  gcpStorageBucket: string;
}

export interface SettingsTestResult {
  plivo: { ok: boolean; detail: string };
  storage: { ok: boolean; detail: string };
}

export const apiClient = axios.create({
  baseURL: '/api',
  timeout: 5000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export async function fetchHealth(): Promise<{ status: string; db: string }> {
  const { data } = await apiClient.get<{ status: string; db: string }>('/health');
  return data;
}

export async function fetchStats(): Promise<AdminStats> {
  const { data } = await apiClient.get<AdminStats>('/admin/stats');
  return data;
}

export async function fetchCalls(params: {
  page?: number;
  limit?: number;
  q?: string;
  portalId?: string;
  status?: string;
  digitPressed?: string;
}): Promise<PaginatedCallsResponse> {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
  );
  const { data } = await apiClient.get<PaginatedCallsResponse>('/admin/calls', {
    params: cleanParams,
  });
  return data;
}

export async function fetchCallById(id: string): Promise<CallLogItem> {
  const { data } = await apiClient.get<CallLogItem>(`/admin/calls/${id}`);
  return data;
}

export async function retryCallWebhook(id: string): Promise<WebhookDeliveryItem> {
  const { data } = await apiClient.post<WebhookDeliveryItem>(`/admin/calls/${id}/retry-webhook`);
  return data;
}

export async function fetchPortals(): Promise<{ items: PortalItem[] }> {
  const { data } = await apiClient.get<{ items: PortalItem[] }>('/admin/portals');
  return data;
}

export async function createPortal(payload: {
  name: string;
  defaultCallbackUrl?: string | null;
  defaultLanguage?: string;
  defaultVoice?: string;
  defaultScript?: string | null;
  dtmfActions?: DtmfActionRule[];
  fallbackOnMissed?: boolean;
  isActive?: boolean;
}): Promise<PortalItem> {
  const { data } = await apiClient.post<PortalItem>('/admin/portals', payload);
  return data;
}

export async function updatePortal(
  id: string,
  payload: {
    name?: string;
    defaultCallbackUrl?: string | null;
    defaultLanguage?: string;
    defaultVoice?: string;
    defaultScript?: string | null;
    dtmfActions?: DtmfActionRule[];
    fallbackOnMissed?: boolean;
    isActive?: boolean;
    rotateKey?: boolean;
    rotateCallbackSecret?: boolean;
  }
): Promise<PortalItem> {
  const { data } = await apiClient.patch<PortalItem>(`/admin/portals/${id}`, payload);
  return data;
}

export function getApiErrorMessage(err: unknown, fallback = 'Request failed'): string {
  if (axios.isAxiosError(err)) {
    const body = err.response?.data as { message?: string; error?: string } | undefined;
    if (body?.message) {
      return body.message;
    }
    if (body?.error) {
      return body.error;
    }
    return err.message || fallback;
  }
  return err instanceof Error ? err.message : fallback;
}

export async function triggerTestCall(payload: {
  portalId: string;
  phone: string;
  message: string;
  language: string;
  voice?: string;
  variables?: Record<string, string | number | boolean>;
  metadata?: Record<string, unknown>;
  referenceId: string;
  callbackUrl: string;
}): Promise<CallLogItem> {
  const { data } = await apiClient.post<CallLogItem>('/admin/test-call', payload);
  return data;
}

export async function fetchSettings(): Promise<RuntimeSettings> {
  const { data } = await apiClient.get<RuntimeSettings>('/admin/settings');
  return data;
}

export async function updateSettings(
  patch: Partial<RuntimeSettings>
): Promise<RuntimeSettings> {
  const { data } = await apiClient.patch<RuntimeSettings>('/admin/settings', patch);
  return data;
}

export async function testSettingsConnections(): Promise<SettingsTestResult> {
  const { data } = await apiClient.post<SettingsTestResult>('/admin/settings/test');
  return data;
}
