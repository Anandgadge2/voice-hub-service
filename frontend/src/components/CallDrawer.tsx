'use client';

import { useState } from 'react';
import { RefreshCw, Volume2, Webhook, X } from 'lucide-react';
import { getApiErrorMessage, retryCallWebhook, type CallLogItem } from '@/lib/api';
import { DigitPill, StatusBadge, WebhookStatusBadge } from './StatusBadge';

interface CallDrawerProps {
  call: CallLogItem | null;
  onClose: () => void;
  onUpdated: (updatedCall: CallLogItem) => void;
}

export function CallDrawer({ call, onClose, onUpdated }: CallDrawerProps) {
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  if (!call) {
    return null;
  }

  const latestDelivery = call.webhookDeliveries?.[0];

  const handleRetry = async () => {
    setRetrying(true);
    setRetryError(null);
    try {
      const delivery = await retryCallWebhook(call.id);
      const nextDeliveries = [delivery, ...(call.webhookDeliveries ?? [])];
      onUpdated({ ...call, webhookDeliveries: nextDeliveries });
    } catch (err: unknown) {
      setRetryError(getApiErrorMessage(err, 'Retry failed'));
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30" onClick={onClose}>
      <div
        className="w-full max-w-[480px] bg-white h-full border-l border-slate-200 flex flex-col shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">Call Inspection</h2>
              <StatusBadge status={call.status} />
            </div>
            <p className="text-xs font-mono text-slate-500 mt-1">{call.id}</p>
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

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Portal</div>
              <div className="font-semibold text-slate-900 mt-0.5 capitalize">
                {call.portal?.name ?? call.portalId}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Phone</div>
              <div className="font-mono font-medium text-slate-900 mt-0.5">{call.phone}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Reference ID</div>
              <div className="font-mono text-slate-900 mt-0.5 truncate" title={call.referenceId}>
                {call.referenceId}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Keypad / Duration / Cost</div>
              <div className="flex items-center gap-2 mt-1">
                <DigitPill digit={call.digitPressed} />
                <span className="font-mono text-slate-700">
                  {call.durationSec}s · ₹{call.estimatedCostInr.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              <Volume2 className="w-3.5 h-3.5 text-indigo-600" />
              Spoken &lt;Speak&gt; Script ({call.language})
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-800 leading-relaxed">
              {call.message}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Plivo Telephony Metadata
            </div>
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
              <div className="px-3.5 py-2.5 flex justify-between gap-4">
                <span className="text-slate-500">Request UUID</span>
                <span className="font-mono text-slate-800 truncate">
                  {call.plivoRequestUuid ?? '—'}
                </span>
              </div>
              <div className="px-3.5 py-2.5 flex justify-between gap-4">
                <span className="text-slate-500">Call UUID</span>
                <span className="font-mono text-slate-800 truncate">
                  {call.plivoCallUuid ?? '—'}
                </span>
              </div>
              <div className="px-3.5 py-2.5 flex justify-between gap-4">
                <span className="text-slate-500">Hangup Cause</span>
                <span className="font-mono text-slate-800">{call.hangupCause ?? '—'}</span>
              </div>
              <div className="px-3.5 py-2.5 flex justify-between gap-4">
                <span className="text-slate-500">Created</span>
                <span className="font-mono text-slate-800">
                  {new Date(call.createdAt).toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Webhook className="w-3.5 h-3.5 text-indigo-600" />
                Webhook Delivery
              </div>
              <div className="flex items-center gap-2">
                <WebhookStatusBadge deliveries={call.webhookDeliveries} />
                <button
                  type="button"
                  onClick={() => void handleRetry()}
                  disabled={retrying}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${retrying ? 'animate-spin' : ''}`} />
                  Retry Callback
                </button>
              </div>
            </div>

            {retryError && (
              <div className="mb-2 px-3 py-2 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {retryError}
              </div>
            )}

            <div className="text-xs font-mono text-slate-600 mb-2 truncate" title={call.callbackUrl}>
              POST {call.callbackUrl}
            </div>

            {latestDelivery ? (
              <div className="space-y-2">
                <div className="text-xs text-slate-500 flex justify-between">
                  <span>Attempt #{latestDelivery.attempts}</span>
                  <span>{new Date(latestDelivery.createdAt).toLocaleString()}</span>
                </div>
                <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
                  {JSON.stringify(latestDelivery.payload, null, 2)}
                </pre>
                {latestDelivery.responseBody && (
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-700 break-all">
                    Response: {latestDelivery.responseBody}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-lg border border-dashed border-slate-300 text-xs text-slate-500 text-center">
                No webhook deliveries recorded yet. Click Retry Callback to test delivery.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
