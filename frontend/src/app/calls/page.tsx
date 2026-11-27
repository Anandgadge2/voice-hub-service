'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { CallDrawer } from '@/components/CallDrawer';
import { DigitPill, StatusBadge, WebhookStatusBadge } from '@/components/StatusBadge';
import {
  fetchCallById,
  fetchCalls,
  fetchPortals,
  type CallLogItem,
  type PortalItem,
} from '@/lib/api';

const STATUS_OPTIONS = ['QUEUED', 'ANSWERED', 'COMPLETED', 'NO_ANSWER', 'FAILED'] as const;

export default function CallsPage() {
  const [calls, setCalls] = useState<CallLogItem[]>([]);
  const [portals, setPortals] = useState<PortalItem[]>([]);
  const [selectedCall, setSelectedCall] = useState<CallLogItem | null>(null);

  const [search, setSearch] = useState('');
  const [portalId, setPortalId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCalls = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchCalls({
        page,
        limit: 20,
        q: search.trim() || undefined,
        portalId: portalId || undefined,
        status: status || undefined,
      });
      setCalls(res.items);
      setTotalPages(res.pagination.totalPages);
      setTotal(res.pagination.total);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load call logs');
    } finally {
      setLoading(false);
    }
  }, [page, search, portalId, status]);

  useEffect(() => {
    void fetchPortals()
      .then((res) => setPortals(res.items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    void loadCalls();
  }, [loadCalls]);

  const handleInspect = async (call: CallLogItem) => {
    setSelectedCall(call);
    try {
      const full = await fetchCallById(call.id);
      setSelectedCall(full);
    } catch {
      // Retain summary row if detail request fails
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Call Logs</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Inspect Plivo call transcripts, DTMF keypad actions, and portal webhook deliveries
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadCalls()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search phone (+91...) or reference_id..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
        </div>

        <select
          value={portalId}
          onChange={(e) => {
            setPage(1);
            setPortalId(e.target.value);
          }}
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
        >
          <option value="">All Portals</option>
          {portals.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
        >
          <option value="">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-medium">Time</th>
                <th className="px-4 py-3 font-medium">Portal</th>
                <th className="px-4 py-3 font-medium">Reference ID</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Digit</th>
                <th className="px-4 py-3 font-medium">Duration</th>
                <th className="px-4 py-3 font-medium">Cost (₹)</th>
                <th className="px-4 py-3 font-medium">Webhook</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {calls.length ? (
                calls.map((call) => (
                  <tr
                    key={call.id}
                    onClick={() => void handleInspect(call)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {new Date(call.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800 capitalize">
                      {call.portal?.name ?? '—'}
                    </td>
                    <td
                      className="px-4 py-3 font-mono text-xs text-slate-700 max-w-[160px] truncate"
                      title={call.referenceId}
                    >
                      {call.referenceId}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-800 whitespace-nowrap">
                      {call.phone}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={call.status} />
                    </td>
                    <td className="px-4 py-3">
                      <DigitPill digit={call.digitPressed} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {call.durationSec}s
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-800">
                      ₹{call.estimatedCostInr.toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <WebhookStatusBadge deliveries={call.webhookDeliveries} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-xs text-slate-500">
                    {loading ? 'Loading call logs...' : 'No calls match your current filters.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing page {page} of {totalPages} ({total} total calls)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1 rounded border border-slate-200 bg-white text-slate-700 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-2.5 py-1 rounded border border-slate-200 bg-white text-slate-700 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <CallDrawer
        call={selectedCall}
        onClose={() => setSelectedCall(null)}
        onUpdated={(updated) => {
          setSelectedCall(updated);
          setCalls((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        }}
      />
    </div>
  );
}
