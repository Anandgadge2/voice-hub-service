'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Cpu, RefreshCw, Volume2, Webhook, X } from 'lucide-react';
import { getApiErrorMessage, retryCallWebhook, type CallLogItem } from '@/lib/api';
import { DigitPill, StatusBadge, WebhookStatusBadge } from './StatusBadge';

interface CallDrawerProps {
  call: CallLogItem | null;
  onClose: () => void;
  onUpdated: (updatedCall: CallLogItem) => void;
}

type CallTab = 'summary' | 'context' | 'webhooks';

export function CallDrawer({ call, onClose, onUpdated }: CallDrawerProps) {
  const [tab, setTab] = useState<CallTab>('summary');
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!call) return;
    setTab('summary');
    setRetryError(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [call, onClose]);

  if (!call) {
    return null;
  }

  const deliveries = call.webhookDeliveries ?? [];
  const latestDelivery = deliveries[0];

  const handleCopy = async (id: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
  };

  const handleRetry = async () => {
    setRetrying(true);
    setRetryError(null);
    try {
      const delivery = await retryCallWebhook(call.id);
      const nextDeliveries = [delivery, ...deliveries];
      onUpdated({ ...call, webhookDeliveries: nextDeliveries });
    } catch (err: unknown) {
      setRetryError(getApiErrorMessage(err, 'Retry failed'));
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[540px] bg-white h-full border-l border-slate-200 flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">Call Inspection</h2>
              <StatusBadge status={call.status} />
            </div>
            <div className="flex items-center gap-1.5 mt-1">
              <p className="text-xs font-mono text-slate-500 truncate">{call.id}</p>
              <button
                type="button"
                onClick={() => void handleCopy('callId', call.id)}
                className="text-slate-400 hover:text-indigo-600"
                title="Copy Call ID"
              >
                {copiedId === 'callId' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-3 border-b border-slate-200 flex items-center gap-1 bg-slate-50/70 overflow-x-auto shrink-0">
          {(
            [
              { id: 'summary', label: 'Script & Summary', icon: Volume2 },
              { id: 'context', label: 'Telephony & Metadata', icon: Cpu },
              { id: 'webhooks', label: `Webhooks (${deliveries.length})`, icon: Webhook },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'border-indigo-600 text-indigo-700 bg-white rounded-t-lg'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {tab === 'summary' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="min-w-0 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Portal</div>
                  <div className="font-semibold text-slate-900 mt-0.5 capitalize truncate">
                    {call.portal?.name ?? call.portalId}
                  </div>
                </div>
                <div className="min-w-0 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Target Phone</div>
                  <div className="flex items-center justify-between gap-1 mt-0.5">
                    <span className="font-mono font-medium text-slate-900 truncate">
                      {call.phone}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopy('phone', call.phone)}
                      className="text-slate-400 hover:text-indigo-600 shrink-0"
                    >
                      {copiedId === 'phone' ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="min-w-0 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Reference ID</div>
                  <div className="flex items-center justify-between gap-1 mt-0.5">
                    <span className="font-mono text-slate-900 truncate" title={call.referenceId}>
                      {call.referenceId}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopy('refId', call.referenceId)}
                      className="text-slate-400 hover:text-indigo-600 shrink-0"
                    >
                      {copiedId === 'refId' ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="min-w-0 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Keypad · Duration · Cost</div>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <DigitPill digit={call.digitPressed} />
                    <span className="font-mono text-slate-700">
                      {call.durationSec}s · ₹{call.estimatedCostInr.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  <span>Spoken &lt;Speak&gt; Script</span>
                  <span className="font-mono normal-case text-slate-500">
                    {call.language} · {call.voice || 'Portal Default'}
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-800 leading-relaxed break-words">
                  {call.message}
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800">Latest Webhook Status</div>
                  <div className="text-[11px] font-mono text-slate-500 truncate">
                    {call.callbackUrl}
                  </div>
                </div>
                <div className="shrink-0">
                  <WebhookStatusBadge deliveries={deliveries} />
                </div>
              </div>
            </>
          )}

          {tab === 'context' && (
            <div className="space-y-5">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Plivo Telephony Metadata
                </div>
                <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
                  <div className="px-3.5 py-2.5 flex justify-between gap-4">
                    <span className="text-slate-500 shrink-0">Request UUID</span>
                    <span className="font-mono text-slate-800 truncate min-w-0 text-right">
                      {call.plivoRequestUuid ?? '—'}
                    </span>
                  </div>
                  <div className="px-3.5 py-2.5 flex justify-between gap-4">
                    <span className="text-slate-500 shrink-0">Call UUID</span>
                    <span className="font-mono text-slate-800 truncate min-w-0 text-right">
                      {call.plivoCallUuid ?? '—'}
                    </span>
                  </div>
                  <div className="px-3.5 py-2.5 flex justify-between gap-4">
                    <span className="text-slate-500 shrink-0">Hangup Cause</span>
                    <span className="font-mono text-slate-800 truncate min-w-0 text-right">
                      {call.hangupCause ?? '—'}
                    </span>
                  </div>
                  <div className="px-3.5 py-2.5 flex justify-between gap-4">
                    <span className="text-slate-500 shrink-0">Idempotency Key</span>
                    <span className="font-mono text-slate-800 truncate min-w-0 text-right">
                      {call.idempotencyKey ?? '—'}
                    </span>
                  </div>
                  <div className="px-3.5 py-2.5 flex justify-between gap-4">
                    <span className="text-slate-500 shrink-0">Created</span>
                    <span className="font-mono text-slate-800 text-right">
                      {new Date(call.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Template Variables
                </div>
                <pre className="p-3.5 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
                  {JSON.stringify(call.variables ?? {}, null, 2)}
                </pre>
              </div>

              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Portal Metadata (Echoed on Callback)
                </div>
                <pre className="p-3.5 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
                  {JSON.stringify(call.metadata ?? {}, null, 2)}
                </pre>
              </div>
            </div>
          )}

          {tab === 'webhooks' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-mono text-slate-600 truncate" title={call.callbackUrl}>
                  POST {call.callbackUrl}
                </div>
                <button
                  type="button"
                  onClick={() => void handleRetry()}
                  disabled={retrying}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
                  Retry Callback
                </button>
              </div>

              {retryError && (
                <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {retryError}
                </div>
              )}

              {deliveries.length ? (
                <div className="space-y-4">
                  {deliveries.map((deliv, idx) => (
                    <div
                      key={deliv.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-800">
                            Attempt #{deliv.attempts}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-mono text-[11px] border ${
                              deliv.success
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            HTTP {deliv.httpStatus ?? 'ERR'}
                          </span>
                        </div>
                        <span className="text-slate-500">
                          {new Date(deliv.createdAt).toLocaleString()}
                        </span>
                      </div>

                      {idx === 0 && latestDelivery && (
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopy('payload', JSON.stringify(deliv.payload, null, 2))
                            }
                            className="absolute right-2.5 top-2.5 p-1.5 rounded bg-slate-800 text-slate-300 hover:text-white"
                            title="Copy Payload"
                          >
                            {copiedId === 'payload' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
                            {JSON.stringify(deliv.payload, null, 2)}
                          </pre>
                        </div>
                      )}

                      {deliv.responseBody && (
                        <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-[11px] font-mono text-slate-700 break-all">
                          Response: {deliv.responseBody}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 rounded-xl border border-dashed border-slate-300 text-xs text-slate-500 text-center">
                  No webhook deliveries recorded yet. Click <strong>Retry Callback</strong> to dispatch manually.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
