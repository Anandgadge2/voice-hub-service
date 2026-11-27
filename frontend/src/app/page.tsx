'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Hash,
  IndianRupee,
  PhoneCall,
  PhoneIncoming,
  RefreshCw,
  Webhook,
} from 'lucide-react';
import { CallDrawer } from '@/components/CallDrawer';
import { KpiCard } from '@/components/KpiCard';
import { DigitPill, StatusBadge, WebhookStatusBadge } from '@/components/StatusBadge';
import {
  fetchCallById,
  fetchCalls,
  fetchStats,
  getCachedCalls,
  getCachedStats,
  type AdminStats,
  type CallLogItem,
} from '@/lib/api';

const STATUS_COLORS: Record<string, string> = {
  COMPLETED: 'bg-emerald-500',
  ANSWERED: 'bg-indigo-500',
  QUEUED: 'bg-sky-400',
  NO_ANSWER: 'bg-amber-400',
  FAILED: 'bg-rose-500',
};

export default function OverviewPage() {
  const initialStats = getCachedStats();
  const initialCalls = getCachedCalls({ page: 1, limit: 10 });

  const [stats, setStats] = useState<AdminStats | null>(initialStats);
  const [recentCalls, setRecentCalls] = useState<CallLogItem[]>(initialCalls?.items ?? []);
  const [selectedCall, setSelectedCall] = useState<CallLogItem | null>(null);
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);
  const [loading, setLoading] = useState(!initialStats || !initialCalls);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async (force = false) => {
    if (!getCachedStats() || force) {
      setLoading(true);
    }
    setError(null);
    try {
      const [statsRes, callsRes] = await Promise.all([
        fetchStats({ force }),
        fetchCalls({ page: 1, limit: 10 }, { force }),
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
    void loadOverview(false);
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

  const dailyTrend = stats?.dailyTrend ?? [];
  const maxDailyCalls = Math.max(1, ...dailyTrend.map((d) => d.totalCalls));
  const activeDay =
    dailyTrend.find((d) => d.date === hoveredDay) ??
    dailyTrend[dailyTrend.length - 1] ??
    null;

  const statusBreakdown = stats?.statusBreakdown ?? [];
  const totalStatusCount = Math.max(
    1,
    statusBreakdown.reduce((acc, s) => acc + s.count, 0)
  );
  const digitBreakdown = stats?.digitBreakdown ?? [];
  const maxDigitCount = Math.max(1, ...digitBreakdown.map((d) => d.count));

  const maxPortalCalls = Math.max(
    1,
    ...(stats?.portalBreakdown.map((p) => p.totalCalls) ?? [1])
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Overview &amp; Voice Analytics
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time Plivo outbound telemetry, keypad conversions, and webhook delivery health
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadOverview(true)}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            href="/test"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 whitespace-nowrap"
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

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <KpiCard
          label="Total Calls"
          value={stats ? String(stats.totalCalls) : '—'}
          hint={stats ? `${stats.totalMinutes} billed min` : 'Loading...'}
          icon={<PhoneCall className="w-4 h-4" />}
        />
        <KpiCard
          label="Answer Rate"
          value={stats ? `${stats.answerRatePct}%` : '—'}
          hint={stats ? `${stats.answeredCalls} answered` : 'Loading...'}
          icon={<PhoneIncoming className="w-4 h-4" />}
        />
        <KpiCard
          label="Keypad Conversion"
          value={stats ? `${stats.keypadActionPct}%` : '—'}
          hint={stats ? `${stats.dtmfCalls} DTMF clicks` : 'Loading...'}
          icon={<Hash className="w-4 h-4" />}
        />
        <KpiCard
          label="Webhook Success"
          value={stats?.webhookStats ? `${stats.webhookStats.successRatePct}%` : '—'}
          hint={
            stats?.webhookStats
              ? `${stats.webhookStats.successDeliveries}/${stats.webhookStats.totalDeliveries} delivered`
              : 'Loading...'
          }
          icon={<Webhook className="w-4 h-4" />}
        />
        <KpiCard
          label="Est. Cost"
          value={stats ? `₹${stats.totalCostInr.toFixed(2)}` : '—'}
          hint="₹0.38/min Plivo India"
          icon={<IndianRupee className="w-4 h-4" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 min-w-0 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Activity className="w-4 h-4 text-indigo-600 shrink-0" />
                14-Day Call &amp; Keypad Trend
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Hover a bar to inspect daily volume, answered calls, and DTMF clicks
              </p>
            </div>
            {activeDay && (
              <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-700 max-w-full truncate">
                <span className="font-semibold text-slate-900">{activeDay.date}</span> ·{' '}
                {activeDay.totalCalls} calls · {activeDay.answeredCalls} ans ·{' '}
                {activeDay.dtmfCalls} dtmf · ₹{activeDay.costInr.toFixed(2)}
              </div>
            )}
          </div>

          {dailyTrend.length ? (
            <div className="pt-2">
              <div className="h-44 flex items-end gap-1 sm:gap-1.5 border-b border-slate-200 pb-2">
                {dailyTrend.map((day) => {
                  const totalH = Math.round((day.totalCalls / maxDailyCalls) * 100);
                  const ansH = Math.round((day.answeredCalls / maxDailyCalls) * 100);
                  const dtmfH = Math.round((day.dtmfCalls / maxDailyCalls) * 100);
                  const isHovered = hoveredDay === day.date;
                  return (
                    <div
                      key={day.date}
                      onMouseEnter={() => setHoveredDay(day.date)}
                      onMouseLeave={() => setHoveredDay(null)}
                      className={`flex-1 min-w-0 h-full flex flex-col justify-end items-center gap-1 rounded-t px-0.5 transition-colors cursor-pointer ${
                        isHovered ? 'bg-indigo-50/70' : ''
                      }`}
                    >
                      <div className="w-full h-full flex items-end justify-center gap-0.5">
                        <div
                          className="w-1.5 sm:w-2.5 rounded-t bg-slate-200 transition-all"
                          style={{ height: `${day.totalCalls > 0 ? Math.max(8, totalH) : 2}%` }}
                          title={`Total: ${day.totalCalls}`}
                        />
                        <div
                          className="w-1.5 sm:w-2.5 rounded-t bg-indigo-500 transition-all"
                          style={{ height: `${day.answeredCalls > 0 ? Math.max(8, ansH) : 0}%` }}
                          title={`Answered: ${day.answeredCalls}`}
                        />
                        <div
                          className="w-1.5 sm:w-2.5 rounded-t bg-emerald-500 transition-all"
                          style={{ height: `${day.dtmfCalls > 0 ? Math.max(8, dtmfH) : 0}%` }}
                          title={`DTMF: ${day.dtmfCalls}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-400 pt-1.5">
                <span>{dailyTrend[0]?.date.slice(5)}</span>
                <div className="flex items-center gap-3 text-[11px] font-sans text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-slate-300" /> Total
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-indigo-500" /> Answered
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-emerald-500" /> Keypad Click
                  </span>
                </div>
                <span>{dailyTrend[dailyTrend.length - 1]?.date.slice(5)}</span>
              </div>
            </div>
          ) : (
            <div className="h-44 flex items-center justify-center text-xs text-slate-400">
              {loading ? 'Loading trend...' : 'No call history in the last 14 days.'}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 min-w-0 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">Call Outcomes</span>
              <span className="text-xs text-slate-400">{stats?.totalCalls ?? 0} total</span>
            </div>
            {statusBreakdown.length ? (
              <>
                <div className="h-3 w-full rounded-full overflow-hidden flex bg-slate-100">
                  {statusBreakdown.map((item) => (
                    <div
                      key={item.status}
                      className={STATUS_COLORS[item.status] ?? 'bg-slate-400'}
                      style={{ width: `${(item.count / totalStatusCount) * 100}%` }}
                      title={`${item.status}: ${item.count}`}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {statusBreakdown.map((item) => (
                    <div
                      key={item.status}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-50 border border-slate-200 text-[11px]"
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${STATUS_COLORS[item.status] ?? 'bg-slate-400'}`}
                      />
                      <span className="font-medium text-slate-700">{item.status}</span>
                      <span className="font-mono text-slate-500">{item.count}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-xs text-slate-400">No outcome data yet.</div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">Keypad Click Distribution</span>
              <span className="text-xs text-slate-400">DTMF Digits</span>
            </div>
            {digitBreakdown.length ? (
              <div className="space-y-2">
                {digitBreakdown.map((item) => (
                  <div key={item.digit} className="flex items-center gap-2.5 text-xs">
                    <span className="w-12 font-mono font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded px-1.5 py-0.5 text-center">
                      Key {item.digit}
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${Math.max(8, (item.count / maxDigitCount) * 100)}%` }}
                      />
                    </div>
                    <span className="w-8 text-right font-mono text-slate-600">{item.count}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-slate-400">No keypad clicks captured yet.</div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 min-w-0 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 min-w-0">
              <BarChart3 className="w-4 h-4 text-indigo-600 shrink-0" />
              <span className="truncate">Portal Call Distribution</span>
            </div>
            <span className="text-xs text-slate-400 shrink-0">Volume &amp; Answer Ratio</span>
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
                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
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

        <div className="lg:col-span-7 min-w-0 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Portal Usage Breakdown</h2>
            <Link
              href="/portals"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap"
            >
              Manage Portals →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="pl-4 pr-2.5 py-3 font-medium whitespace-nowrap">Portal</th>
                  <th className="px-2.5 py-3 font-medium whitespace-nowrap">Calls</th>
                  <th className="px-2.5 py-3 font-medium whitespace-nowrap">Answered</th>
                  <th className="px-2.5 py-3 font-medium whitespace-nowrap">DTMF</th>
                  <th className="px-2.5 py-3 font-medium whitespace-nowrap">Duration</th>
                  <th className="pl-2.5 pr-4 py-3 font-medium text-right whitespace-nowrap">
                    Cost (₹)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats?.portalBreakdown.length ? (
                  stats.portalBreakdown.map((item) => (
                    <tr key={item.portalId} className="hover:bg-slate-50/70">
                      <td className="pl-4 pr-2.5 py-3 font-medium text-slate-900 capitalize whitespace-nowrap">
                        {item.portalName}
                      </td>
                      <td className="px-2.5 py-3 tabular-nums text-slate-700">{item.totalCalls}</td>
                      <td className="px-2.5 py-3 tabular-nums text-slate-700">
                        {item.answeredCalls}
                      </td>
                      <td className="px-2.5 py-3 tabular-nums text-slate-700">{item.dtmfCalls}</td>
                      <td className="px-2.5 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {item.totalDurationSec}s
                      </td>
                      <td className="pl-2.5 pr-4 py-3 font-mono text-xs text-slate-900 text-right whitespace-nowrap">
                        ₹{item.totalCostInr.toFixed(2)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-xs text-slate-500">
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
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">Recent 10 Calls</h2>
          <Link
            href="/calls"
            className="text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap"
          >
            View All Calls →
          </Link>
        </div>

        <div className="md:hidden divide-y divide-slate-100">
          {recentCalls.length ? (
            recentCalls.map((call) => (
              <div
                key={call.id}
                onClick={() => void handleInspectCall(call)}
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
                    <WebhookStatusBadge deliveries={call.webhookDeliveries} />
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="px-4 py-8 text-center text-xs text-slate-500">
              {loading
                ? 'Loading recent calls...'
                : 'No calls triggered yet. Use Test Caller to initiate your first call.'}
            </div>
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="pl-4 pr-3 py-3 font-medium whitespace-nowrap">Time</th>
                <th className="px-3 py-3 font-medium whitespace-nowrap">Portal</th>
                <th className="px-3 py-3 font-medium whitespace-nowrap">Reference ID</th>
                <th className="px-3 py-3 font-medium whitespace-nowrap">Phone</th>
                <th className="px-3 py-3 font-medium whitespace-nowrap">Status</th>
                <th className="px-3 py-3 font-medium whitespace-nowrap">Digit</th>
                <th className="pl-3 pr-4 py-3 font-medium whitespace-nowrap">Webhook</th>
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
                    <td className="pl-4 pr-3 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {new Date(call.createdAt).toLocaleString()}
                    </td>
                    <td className="px-3 py-3 font-medium text-slate-800 capitalize whitespace-nowrap">
                      {call.portal?.name ?? '—'}
                    </td>
                    <td
                      className="px-3 py-3 font-mono text-xs text-slate-700 max-w-[140px] truncate"
                      title={call.referenceId}
                    >
                      {call.referenceId}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-slate-800 whitespace-nowrap">
                      {call.phone}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <StatusBadge status={call.status} />
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <DigitPill digit={call.digitPressed} />
                    </td>
                    <td className="pl-3 pr-4 py-3 whitespace-nowrap">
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
