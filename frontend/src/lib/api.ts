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
  enforcePortalVoice?: boolean;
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

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedCallsResponse {
  items: CallLogItem[];
  pagination: PaginationMeta;
}

export interface PaginatedPortalsResponse {
  items: PortalItem[];
  pagination: PaginationMeta;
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
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const CACHE_TTL_MS = 30_000;

interface CacheEntry<T> {
  data: T;
  ts: number;
}

const responseCache = new Map<string, CacheEntry<unknown>>();
const inflightRequests = new Map<string, Promise<unknown>>();

function getCachedValue<T>(key: string): T | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS * 4) {
    responseCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCachedValue<T>(key: string, data: T): void {
  responseCache.set(key, { data, ts: Date.now() });
}

function invalidateCachePrefix(prefix: string): void {
  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) {
      responseCache.delete(key);
    }
  }
}

async function cachedGet<T>(key: string, fetcher: () => Promise<T>, force = false): Promise<T> {
  if (!force) {
    const existing = responseCache.get(key);
    if (existing && Date.now() - existing.ts < CACHE_TTL_MS) {
      return existing.data as T;
    }
  }

  const inflight = inflightRequests.get(key);
  if (inflight) {
    return inflight as Promise<T>;
  }

  const promise = fetcher()
    .then((data) => {
      setCachedValue(key, data);
      return data;
    })
    .finally(() => {
      inflightRequests.delete(key);
    });

  inflightRequests.set(key, promise);
  return promise;
}

function buildCallsKey(params: {
  page?: number;
  limit?: number;
  q?: string;
  portalId?: string;
  status?: string;
  digitPressed?: string;
}): string {
  const cleanParams = Object.fromEntries(
    Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== '')
      .sort(([a], [b]) => a.localeCompare(b))
  );
  return `calls:${JSON.stringify(cleanParams)}`;
}

function buildPortalsPageKey(params: { page?: number; limit?: number; q?: string }): string {
  const cleanParams = Object.fromEntries(
    Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== '')
      .sort(([a], [b]) => a.localeCompare(b))
  );
  return `portals-page:${JSON.stringify(cleanParams)}`;
}

export function getCachedStats(): AdminStats | null {
  return getCachedValue<AdminStats>('stats');
}

export function getCachedPortals(): { items: PortalItem[] } | null {
  return getCachedValue<{ items: PortalItem[] }>('portals:all');
}

export function getCachedPortalsPage(params: {
  page?: number;
  limit?: number;
  q?: string;
}): PaginatedPortalsResponse | null {
  return getCachedValue<PaginatedPortalsResponse>(buildPortalsPageKey(params));
}

export function getCachedCalls(params: {
  page?: number;
  limit?: number;
  q?: string;
  portalId?: string;
  status?: string;
  digitPressed?: string;
}): PaginatedCallsResponse | null {
  return getCachedValue<PaginatedCallsResponse>(buildCallsKey(params));
}

export function getCachedSettings(): RuntimeSettings | null {
  return getCachedValue<RuntimeSettings>('settings');
}

export async function fetchHealth(): Promise<{ status: string; db: string }> {
  const { data } = await apiClient.get<{ status: string; db: string }>('/health');
  return data;
}

export async function fetchStats(options?: { force?: boolean }): Promise<AdminStats> {
  return cachedGet(
    'stats',
    async () => {
      const { data } = await apiClient.get<AdminStats>('/admin/stats');
      return data;
    },
    options?.force
  );
}

export async function fetchCalls(
  params: {
    page?: number;
    limit?: number;
    q?: string;
    portalId?: string;
    status?: string;
    digitPressed?: string;
  },
  options?: { force?: boolean }
): Promise<PaginatedCallsResponse> {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
  );
  return cachedGet(
    buildCallsKey(params),
    async () => {
      const { data } = await apiClient.get<PaginatedCallsResponse>('/admin/calls', {
        params: cleanParams,
      });
      return data;
    },
    options?.force
  );
}

export async function fetchCallById(id: string): Promise<CallLogItem> {
  const { data } = await apiClient.get<CallLogItem>(`/admin/calls/${id}`);
  return data;
}

export async function retryCallWebhook(id: string): Promise<WebhookDeliveryItem> {
  const { data } = await apiClient.post<WebhookDeliveryItem>(`/admin/calls/${id}/retry-webhook`);
  invalidateCachePrefix('calls:');
  invalidateCachePrefix('stats');
  return data;
}

export async function fetchPortals(options?: { force?: boolean }): Promise<{ items: PortalItem[] }> {
  return cachedGet(
    'portals:all',
    async () => {
      const { data } = await apiClient.get<{ items: PortalItem[] }>('/admin/portals');
      return data;
    },
    options?.force
  );
}

export async function fetchPortalsPage(
  params: { page?: number; limit?: number; q?: string },
  options?: { force?: boolean }
): Promise<PaginatedPortalsResponse> {
  const cleanParams = Object.fromEntries(
    Object.entries({ page: params.page ?? 1, limit: params.limit ?? 10, q: params.q }).filter(
      ([, v]) => v !== undefined && v !== ''
    )
  );
  return cachedGet(
    buildPortalsPageKey({ page: params.page ?? 1, limit: params.limit ?? 10, q: params.q }),
    async () => {
      const { data } = await apiClient.get<PaginatedPortalsResponse>('/admin/portals', {
        params: cleanParams,
      });
      return data;
    },
    options?.force
  );
}

export async function createPortal(payload: {
  name: string;
  defaultCallbackUrl?: string | null;
  defaultLanguage?: string;
  defaultVoice?: string;
  defaultScript?: string | null;
  dtmfActions?: DtmfActionRule[];
  fallbackOnMissed?: boolean;
  enforcePortalVoice?: boolean;
  isActive?: boolean;
}): Promise<PortalItem> {
  const { data } = await apiClient.post<PortalItem>('/admin/portals', payload);
  invalidateCachePrefix('portals:');
  invalidateCachePrefix('portals-page:');
  invalidateCachePrefix('stats');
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
    enforcePortalVoice?: boolean;
    isActive?: boolean;
    rotateKey?: boolean;
    rotateCallbackSecret?: boolean;
  }
): Promise<PortalItem> {
  const { data } = await apiClient.patch<PortalItem>(`/admin/portals/${id}`, payload);
  invalidateCachePrefix('portals:');
  invalidateCachePrefix('portals-page:');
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
  invalidateCachePrefix('calls:');
  invalidateCachePrefix('stats');
  return data;
}

export async function fetchSettings(options?: { force?: boolean }): Promise<RuntimeSettings> {
  return cachedGet(
    'settings',
    async () => {
      const { data } = await apiClient.get<RuntimeSettings>('/admin/settings');
      return data;
    },
    options?.force
  );
}

export async function updateSettings(
  patch: Partial<RuntimeSettings>
): Promise<RuntimeSettings> {
  const { data } = await apiClient.patch<RuntimeSettings>('/admin/settings', patch);
  setCachedValue('settings', data);
  return data;
}

export async function testSettingsConnections(): Promise<SettingsTestResult> {
  const { data } = await apiClient.post<SettingsTestResult>('/admin/settings/test');
  return data;
}

export function prefetchRouteData(href?: string): void {
  if (typeof window === 'undefined') return;
  if (!href || href === '/') {
    void fetchStats().catch(() => {});
    void fetchCalls({ page: 1, limit: 10 }).catch(() => {});
  }
  if (!href || href === '/calls') {
    void fetchCalls({ page: 1, limit: 20 }).catch(() => {});
    void fetchPortals().catch(() => {});
  }
  if (!href || href === '/portals') {
    void fetchPortalsPage({ page: 1, limit: 10 }).catch(() => {});
    void fetchSettings().catch(() => {});
  }
  if (!href || href === '/test') {
    void fetchPortals().catch(() => {});
    void fetchSettings().catch(() => {});
  }
  if (!href || href === '/settings') {
    void fetchSettings().catch(() => {});
  }
}
