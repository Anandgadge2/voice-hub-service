'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { CallDrawer } from '@/components/CallDrawer';
import { Pagination } from '@/components/Pagination';
import { DigitPill, StatusBadge, WebhookStatusBadge } from '@/components/StatusBadge';
import {
  fetchCallById,
  fetchCalls,
  fetchPortals,
  getCachedCalls,
  getCachedPortals,
  type CallLogItem,
  type PortalItem,
} from '@/lib/api';

const STATUS_OPTIONS = ['QUEUED', 'ANSWERED', 'COMPLETED', 'NO_ANSWER', 'FAILED'] as const;

export default function CallsPage() {
  const initialCalls = getCachedCalls({ page: 1, limit: 20 });
  const initialPortals = getCachedPortals();

  const [calls, setCalls] = useState<CallLogItem[]>(initialCalls?.items ?? []);
  const [portals, setPortals] = useState<PortalItem[]>(initialPortals?.items ?? []);
  const [selectedCall, setSelectedCall] = useState<CallLogItem | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [portalId, setPortalId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalPages, setTotalPages] = useState(initialCalls?.pagination.totalPages ?? 1);
  const [total, setTotal] = useState(initialCalls?.pagination.total ?? 0);
  const [loading, setLoading] = useState(!initialCalls);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadCalls = useCallback(
    async (force = false) => {
      const queryParams = {
        page,
        limit,
        q: search || undefined,
        portalId: portalId || undefined,
        status: status || undefined,
      };
      const cached = getCachedCalls(queryParams);
      if (cached && !force) {
        setCalls(cached.items);
        setTotalPages(cached.pagination.totalPages);
        setTotal(cached.pagination.total);
        setLoading(false);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const res = await fetchCalls(queryParams, { force });
        setCalls(res.items);
        setTotalPages(res.pagination.totalPages);
        setTotal(res.pagination.total);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to load call logs');
      } finally {
        setLoading(false);
      }
    },
    [page, limit, search, portalId, status]
  );

  useEffect(() => {
    void fetchPortals()
      .then((res) => setPortals(res.items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    void loadCalls(false);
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
          onClick={() => void loadCalls(true)}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative md:col-span-2 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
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
          className="min-w-0 w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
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
          className="min-w-0 w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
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
        <div className="md:hidden divide-y divide-slate-100">
          {calls.length ? (
            calls.map((call) => (
              <div
                key={call.id}
                onClick={() => void handleInspect(call)}
                className="p-4 space-y-2 hover:bg-slate-50 cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-sm text-slate-900 capitalize truncate">
                    {call.portal?.name ?? '—'}
                  </span>
                  <StatusBadge status={call.status} />
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-slate-800">{call.phone}</span>
                  <span className="text-slate-500 tabular-nums">
                    {new Date(call.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span
                    className="font-mono text-slate-600 truncate max-w-[180px]"
                    title={call.referenceId}
                  >
                    Ref: {call.referenceId}
                  </span>
                  <div className="flex items-center gap-2">
                    <DigitPill digit={call.digitPressed} />
                    <span className="font-mono text-slate-600">{call.durationSec}s</span>
                    <span className="font-mono text-slate-800">
                      ₹{call.estimatedCostInr.toFixed(2)}
                    </span>
                    <WebhookStatusBadge deliveries={call.webhookDeliveries} />
                  </div>
                </div>
              </div>
            ))
          ) : loading ? (
            <div className="p-4 space-y-3 animate-pulse">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="h-14 bg-slate-100 rounded-lg" />
              ))}
            </div>
          ) : (
            <div className="px-4 py-10 text-center text-xs text-slate-500">
              No calls match your current filters.
            </div>
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="pl-4 pr-2.5 py-3 font-medium whitespace-nowrap">Time</th>
                <th className="px-2.5 py-3 font-medium whitespace-nowrap">Portal</th>
                <th className="px-2.5 py-3 font-medium whitespace-nowrap">Reference ID</th>
                <th className="px-2.5 py-3 font-medium whitespace-nowrap">Phone</th>
                <th className="px-2.5 py-3 font-medium whitespace-nowrap">Status</th>
                <th className="px-2.5 py-3 font-medium whitespace-nowrap">Digit</th>
                <th className="px-2.5 py-3 font-medium whitespace-nowrap">Duration</th>
                <th className="px-2.5 py-3 font-medium whitespace-nowrap">Cost (₹)</th>
                <th className="pl-2.5 pr-4 py-3 font-medium whitespace-nowrap">Webhook</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {calls.length ? (
                calls.map((call) => {
                  const created = new Date(call.createdAt);
                  return (
                    <tr
                      key={call.id}
                      onClick={() => void handleInspect(call)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td
                        className="pl-4 pr-2.5 py-2.5 text-xs text-slate-500 whitespace-nowrap leading-tight"
                        title={created.toLocaleString()}
                      >
                        <div>{created.toLocaleDateString()}</div>
                        <div className="text-[11px] text-slate-400">
                          {created.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>
                      <td className="px-2.5 py-3 font-medium text-slate-800 capitalize whitespace-nowrap">
                        {call.portal?.name ?? '—'}
                      </td>
                      <td
                        className="px-2.5 py-3 font-mono text-xs text-slate-700 max-w-[120px] truncate"
                        title={call.referenceId}
                      >
                        {call.referenceId}
                      </td>
                      <td className="px-2.5 py-3 font-mono text-xs text-slate-800 whitespace-nowrap">
                        {call.phone}
                      </td>
                      <td className="px-2.5 py-3 whitespace-nowrap">
                        <StatusBadge status={call.status} />
                      </td>
                      <td className="px-2.5 py-3 whitespace-nowrap">
                        <DigitPill digit={call.digitPressed} />
                      </td>
                      <td className="px-2.5 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {call.durationSec}s
                      </td>
                      <td className="px-2.5 py-3 font-mono text-xs text-slate-800 whitespace-nowrap">
                        ₹{call.estimatedCostInr.toFixed(2)}
                      </td>
                      <td className="pl-2.5 pr-4 py-3 whitespace-nowrap">
                        <WebhookStatusBadge deliveries={call.webhookDeliveries} />
                      </td>
                    </tr>
                  );
                })
              ) : loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    {Array.from({ length: 9 }).map((__, colIdx) => (
                      <td key={colIdx} className="px-2.5 py-3.5">
                        <div className="h-3.5 bg-slate-100 rounded w-16" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-xs text-slate-500">
                    No calls match your current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={page}
          limit={limit}
          total={total}
          totalPages={totalPages}
          itemLabel="calls"
          onPageChange={setPage}
          onLimitChange={(nextLimit) => {
            setPage(1);
            setLimit(nextLimit);
          }}
        />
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
