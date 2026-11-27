'use client';

import type { CallStatus, WebhookDeliveryItem } from '@/lib/api';

const STATUS_STYLES: Record<CallStatus, string> = {
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ANSWERED: 'bg-blue-50 text-blue-700 border-blue-200',
  QUEUED: 'bg-blue-50 text-blue-700 border-blue-200',
  NO_ANSWER: 'bg-amber-50 text-amber-700 border-amber-200',
  FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function StatusBadge({ status }: { status: CallStatus }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

export function DigitPill({ digit }: { digit: string | null }) {
  if (!digit) {
    return <span className="text-xs text-slate-400">—</span>;
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
      Pressed {digit}
    </span>
  );
}

export function WebhookStatusBadge({
  deliveries,
}: {
  deliveries?: WebhookDeliveryItem[];
}) {
  if (!deliveries || deliveries.length === 0) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
        Pending
      </span>
    );
  }
  const latest = deliveries[0];
  if (latest.success) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono">
        {latest.httpStatus ?? 200} OK
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200 font-mono">
      {latest.httpStatus ? `${latest.httpStatus} ERR` : 'NET ERR'}
    </span>
  );
}
