'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  BarChart3,
  Hash,
  IndianRupee,
  PhoneCall,
  PhoneIncoming,
  RefreshCw,
} from 'lucide-react';
import { CallDrawer } from '@/components/CallDrawer';
import { KpiCard } from '@/components/KpiCard';
import { DigitPill, StatusBadge, WebhookStatusBadge } from '@/components/StatusBadge';
import {
  fetchCallById,
  fetchCalls,
  fetchStats,
  type AdminStats,
  type CallLogItem,
} from '@/lib/api';

export default function OverviewPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recentCalls, setRecentCalls] = useState<CallLogItem[]>([]);
  const [selectedCall, setSelectedCall] = useState<CallLogItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, callsRes] = await Promise.all([
        fetchStats(),
        fetchCalls({ page: 1, limit: 10 }),
      ]);
      setStats(statsRes);
      setRecentCalls(callsRes.items);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load Voice Hub metrics. Ensure backend is running.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleInspectCall = async (call: CallLogItem) => {
    setSelectedCall(call);
    try {
      const detailed = await fetchCallById(call.id);
      setSelectedCall(detailed);
    } catch {
      // Keep summary data visible if detail request fails
    }
  };

  const maxPortalCalls = Math.max(
    1,
    ...(stats?.portalBreakdown.map((p) => p.totalCalls) ?? [1])
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Overview</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time Plivo outbound voice telemetry across connected portals
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            href="/test"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700"
          >
            Trigger Test Call
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Total Calls"
          value={stats ? String(stats.totalCalls) : '—'}
          hint={stats ? `${stats.totalMinutes} total billed minutes` : 'Loading...'}
          icon={<PhoneCall className="w-4 h-4" />}
        />
        <KpiCard
          label="Answer Rate %"
          value={stats ? `${stats.answerRatePct}%` : '—'}
          hint={stats ? `${stats.answeredCalls} answered calls` : 'Loading...'}
          icon={<PhoneIncoming className="w-4 h-4" />}
        />
        <KpiCard
          label="Keypad Action %"
          value={stats ? `${stats.keypadActionPct}%` : '—'}
          hint={stats ? `${stats.dtmfCalls} DTMF responses captured` : 'Loading...'}
          icon={<Hash className="w-4 h-4" />}
        />
        <KpiCard
          label="Est. Cost ₹"
          value={stats ? `₹${stats.totalCostInr.toFixed(2)}` : '—'}
          hint="₹0.38/min Plivo India rate"
          icon={<IndianRupee className="w-4 h-4" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <BarChart3 className="w-4 h-4 text-indigo-600" />
              Portal Call Distribution
            </div>
            <span className="text-xs text-slate-400">Volume & Answer Ratio</span>
          </div>
          <div className="space-y-4">
            {stats?.portalBreakdown.length ? (
              stats.portalBreakdown.map((item) => {
                const widthPct = Math.round((item.totalCalls / maxPortalCalls) * 100);
                const answerPct =
                  item.totalCalls > 0
                    ? Math.round((item.answeredCalls / item.totalCalls) * 100)
                    : 0;
                return (
                  <div key={item.portalId} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 capitalize">
                        {item.portalName}
                      </span>
                      <span className="font-mono text-slate-500">
                        {item.totalCalls} calls · {answerPct}% answered · ₹
                        {item.totalCostInr.toFixed(2)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all"
                        style={{ width: `${Math.max(item.totalCalls > 0 ? 6 : 0, widthPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-xs text-slate-500 py-4 text-center">
                No portal traffic recorded yet.
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Portal Usage Breakdown</h2>
            <Link
              href="/portals"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Manage Portals →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-medium">Portal</th>
                  <th className="px-5 py-3 font-medium">Calls</th>
                  <th className="px-5 py-3 font-medium">Answered</th>
                  <th className="px-5 py-3 font-medium">DTMF</th>
                  <th className="px-5 py-3 font-medium">Duration</th>
                  <th className="px-5 py-3 font-medium text-right">Est. Cost (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats?.portalBreakdown.length ? (
                  stats.portalBreakdown.map((item) => (
                    <tr key={item.portalId} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-medium text-slate-900 capitalize">
                        {item.portalName}
                      </td>
                      <td className="px-5 py-3 tabular-nums text-slate-700">{item.totalCalls}</td>
                      <td className="px-5 py-3 tabular-nums text-slate-700">
                        {item.answeredCalls}
                      </td>
                      <td className="px-5 py-3 tabular-nums text-slate-700">{item.dtmfCalls}</td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-600">
                        {item.totalDurationSec}s
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-900 text-right">
                        ₹{item.totalCostInr.toFixed(2)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-5 py-6 text-center text-xs text-slate-500">
                      {loading ? 'Loading portal breakdown...' : 'No portals registered yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Recent 10 Calls</h2>
          <Link href="/calls" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">
            View All Calls →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3 font-medium">Time</th>
                <th className="px-5 py-3 font-medium">Portal</th>
                <th className="px-5 py-3 font-medium">Reference ID</th>
                <th className="px-5 py-3 font-medium">Phone</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Digit</th>
                <th className="px-5 py-3 font-medium">Webhook</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentCalls.length ? (
                recentCalls.map((call) => (
                  <tr
                    key={call.id}
                    onClick={() => void handleInspectCall(call)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {new Date(call.createdAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3 font-medium text-slate-800 capitalize">
                      {call.portal?.name ?? '—'}
                    </td>
                    <td
                      className="px-5 py-3 font-mono text-xs text-slate-700 max-w-[140px] truncate"
                      title={call.referenceId}
                    >
                      {call.referenceId}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-800">{call.phone}</td>
                    <td className="px-5 py-3">
                      <StatusBadge status={call.status} />
                    </td>
                    <td className="px-5 py-3">
                      <DigitPill digit={call.digitPressed} />
                    </td>
                    <td className="px-5 py-3">
                      <WebhookStatusBadge deliveries={call.webhookDeliveries} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-xs text-slate-500">
                    {loading
                      ? 'Loading recent calls...'
                      : 'No calls triggered yet. Use Test Caller to initiate your first call.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CallDrawer
        call={selectedCall}
        onClose={() => setSelectedCall(null)}
        onUpdated={(updated) => {
          setSelectedCall(updated);
          setRecentCalls((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        }}
      />
    </div>
  );
}
