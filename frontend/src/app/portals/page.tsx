'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Eye,
  EyeOff,
  Hash,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  SlidersHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import { Pagination } from '@/components/Pagination';
import { PortalConfigDrawer } from '@/components/PortalConfigDrawer';
import {
  createPortal,
  fetchPortalsPage,
  fetchSettings,
  getCachedPortalsPage,
  getCachedSettings,
  updatePortal,
  type PortalItem,
} from '@/lib/api';
import {
  getCompatibleLanguage,
  LANGUAGE_OPTIONS,
  PLIVO_VOICE_OPTIONS,
} from '@/lib/voices';

function maskApiKey(key: string): string {
  if (!key || key.length <= 12) {
    return '••••••••';
  }
  return `${key.slice(0, 7)}••••${key.slice(-4)}`;
}

export default function PortalsPage() {
  const initialPage = getCachedPortalsPage({ page: 1, limit: 10 });
  const initialSettings = getCachedSettings();

  const [portals, setPortals] = useState<PortalItem[]>(initialPage?.items ?? []);
  const [baseUrl, setBaseUrl] = useState(initialSettings?.baseUrl || 'http://localhost:8080');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [snippetPortal, setSnippetPortal] = useState<PortalItem | null>(null);
  const [configPortal, setConfigPortal] = useState<PortalItem | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(initialPage?.pagination.totalPages ?? 1);
  const [total, setTotal] = useState(initialPage?.pagination.total ?? 0);

  const [loading, setLoading] = useState(!initialPage);
  const [error, setError] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCallbackUrl, setNewCallbackUrl] = useState('');
  const [newLanguage, setNewLanguage] = useState('en-IN');
  const [newVoice, setNewVoice] = useState('Polly.Aditi');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadPortals = useCallback(
    async (force = false) => {
      const params = { page, limit, q: search || undefined };
      const cached = getCachedPortalsPage(params);
      if (cached && !force) {
        setPortals(cached.items);
        setTotalPages(cached.pagination.totalPages);
        setTotal(cached.pagination.total);
        setLoading(false);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const [res, settings] = await Promise.all([
          fetchPortalsPage(params, { force }),
          fetchSettings().catch(() => null),
        ]);
        setPortals(res.items);
        setTotalPages(res.pagination.totalPages);
        setTotal(res.pagination.total);
        if (settings?.baseUrl) {
          setBaseUrl(settings.baseUrl);
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to fetch portals');
      } finally {
        setLoading(false);
      }
    },
    [page, limit, search]
  );

  useEffect(() => {
    void loadPortals(false);
  }, [loadPortals]);

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const handleToggleActive = async (portal: PortalItem) => {
    try {
      const updated = await updatePortal(portal.id, { isActive: !portal.isActive });
      setPortals((prev) => prev.map((p) => (p.id === portal.id ? updated : p)));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update portal');
    }
  };

  const handleRotateKey = async (portal: PortalItem) => {
    try {
      const updated = await updatePortal(portal.id, { rotateKey: true });
      setPortals((prev) => prev.map((p) => (p.id === portal.id ? updated : p)));
      setRevealedIds((prev) => ({ ...prev, [portal.id]: true }));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to rotate API key');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const created = await createPortal({
        name: newName.trim(),
        defaultCallbackUrl: newCallbackUrl.trim() || null,
        defaultLanguage: newLanguage,
        defaultVoice: newVoice,
      });
      setRevealedIds((prev) => ({ ...prev, [created.id]: true }));
      setConfigPortal(created);
      setNewName('');
      setNewCallbackUrl('');
      setShowAddForm(false);
      await loadPortals(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create portal');
    } finally {
      setCreating(false);
    }
  };

  const buildPortalSnippet = (portal: PortalItem): string => `await axios.post(
  '${baseUrl}/api/v1/calls',
  {
    phone: '+919876543210',
    reference_id: 'YOUR_RECORD_ID',
    // Uses ${portal.name}'s configured voice (${portal.defaultVoice || 'Polly.Aditi'}), script & callback URL automatically
    variables: {
      adminName: 'Ramesh',
      departmentName: 'Water Supply',
      citizenName: 'Prabhu Das',
    },
  },
  {
    timeout: 5000,
    headers: { 'x-api-key': '${portal.apiKey}' },
  }
);`;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Portals, Voices &amp; Keypad Triggers
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Assign a dedicated voice, script template, API key, and keypad action rules (1, 2,
            etc.) per portal
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search portals..."
              className="pl-8 pr-3 py-2 text-sm rounded-lg border border-slate-200 bg-white w-full sm:w-48 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadPortals(true)}
            disabled={loading}
            title="Refresh portals"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 whitespace-nowrap shrink-0"
          >
            {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showAddForm ? 'Cancel' : 'Add Portal'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
        >
          <div className="min-w-0">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Portal Slug Name
            </label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. citizen-helpline"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
            />
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-medium text-slate-700 mb-1">Language</label>
            <select
              value={newLanguage}
              onChange={(e) => setNewLanguage(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-medium text-slate-700 mb-1">Voice</label>
            <select
              value={newVoice}
              onChange={(e) => {
                const nextVoice = e.target.value;
                setNewVoice(nextVoice);
                setNewLanguage((prev) => getCompatibleLanguage(nextVoice, prev));
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
            >
              {PLIVO_VOICE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.value}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Default Callback URL
            </label>
            <input
              type="url"
              value={newCallbackUrl}
              onChange={(e) => setNewCallbackUrl(e.target.value)}
              placeholder="https://portal.com/api/voice-callback"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
            />
          </div>
          <div className="min-w-0 sm:col-span-2 lg:col-span-1">
            <button
              type="submit"
              disabled={creating}
              className="w-full px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap"
            >
              {creating ? 'Creating...' : 'Create & Configure'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
        <div className="md:hidden divide-y divide-slate-100">
          {portals.length ? (
            portals.map((portal) => {
              const revealed = Boolean(revealedIds[portal.id]);
              const rules = Array.isArray(portal.dtmfActions) ? portal.dtmfActions : [];
              return (
                <div key={portal.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 capitalize truncate">
                        {portal.name}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        {portal._count?.callLogs ?? 0} calls logged
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(portal)}
                      className={`inline-flex items-center whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-medium border shrink-0 transition-colors ${
                        portal.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      {portal.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                      <Volume2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{portal.defaultVoice || 'Polly.Aditi'}</span>
                      <span className="font-mono text-[10px] text-indigo-500">
                        ({portal.defaultLanguage || 'en-IN'})
                      </span>
                    </span>
                    <span
                      className={`inline-flex items-center whitespace-nowrap text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                        portal.callbackSecret
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {portal.callbackSecret ? 'HMAC Signed' : 'No Secret'}
                    </span>
                    {portal.fallbackOnMissed && (
                      <span className="inline-flex items-center whitespace-nowrap text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200">
                        Missed Fallback
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    {portal.name.toLowerCase() === 'grievance' ? (
                      <div className="space-y-1">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                          Managed by Client Portal
                        </span>
                        <p className="text-[11px] text-slate-500">
                          Per-company rules sent via <code className="font-mono text-slate-700">dtmf_actions</code>
                        </p>
                      </div>
                    ) : rules.length ? (
                      rules.map((r) => (
                        <div
                          key={r.digit}
                          className="flex items-center gap-2 text-xs text-slate-700 min-w-0"
                        >
                          <span className="inline-flex items-center justify-center gap-0.5 min-w-[30px] px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px] font-semibold text-slate-800 shrink-0">
                            <Hash className="w-2.5 h-2.5 text-slate-500" />
                            {r.digit}
                          </span>
                          <span className="truncate min-w-0" title={r.label}>
                            {r.label}
                          </span>
                        </div>
                      ))
                    ) : (
                      <span className="text-xs text-slate-400">No keypad rules set</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 min-w-0">
                    <code className="text-xs font-mono bg-slate-100 px-2.5 py-1 rounded-md text-slate-800 truncate min-w-0">
                      {revealed ? portal.apiKey : maskApiKey(portal.apiKey)}
                    </code>
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedIds((prev) => ({
                          ...prev,
                          [portal.id]: !prev[portal.id],
                        }))
                      }
                      className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
                      title={revealed ? 'Hide API key' : 'Reveal API key'}
                    >
                      {revealed ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopy(portal.id, portal.apiKey)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-slate-100 shrink-0"
                      title="Copy x-api-key"
                    >
                      {copiedId === portal.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setConfigPortal(portal)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 whitespace-nowrap transition-colors"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                      <span>Voice &amp; Triggers</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSnippetPortal((prev) => (prev?.id === portal.id ? null : portal))
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-100 whitespace-nowrap transition-colors"
                    >
                      <Code2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Code</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRotateKey(portal)}
                      className="inline-flex items-center justify-center p-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors"
                      title="Rotate API Key"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          ) : loading ? (
            <div className="p-5 space-y-3 animate-pulse">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="h-16 bg-slate-100 rounded-lg" />
              ))}
            </div>
          ) : (
            <div className="px-5 py-10 text-center text-xs text-slate-500">
              {search ? 'No portals match your search.' : 'No portals registered yet.'}
            </div>
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="pl-5 pr-3 py-3.5 font-semibold whitespace-nowrap">Portal</th>
                <th className="px-3 py-3.5 font-semibold whitespace-nowrap">Mapped Voice</th>
                <th className="px-3 py-3.5 font-semibold whitespace-nowrap">Keypad Triggers (DTMF)</th>
                <th className="px-3 py-3.5 font-semibold whitespace-nowrap">x-api-key</th>
                <th className="px-3 py-3.5 font-semibold whitespace-nowrap">Status</th>
                <th className="pl-3 pr-5 py-3.5 font-semibold text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {portals.length ? (
                portals.map((portal) => {
                  const revealed = Boolean(revealedIds[portal.id]);
                  const rules = Array.isArray(portal.dtmfActions) ? portal.dtmfActions : [];
                  return (
                    <tr key={portal.id} className="hover:bg-slate-50/70 transition-colors align-top">
                      <td className="pl-5 pr-3 py-4">
                        <div className="flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white text-xs font-semibold flex items-center justify-center shrink-0 uppercase shadow-2xs mt-0.5">
                            {portal.name.slice(0, 1)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 capitalize">{portal.name}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums whitespace-nowrap">
                              {portal._count?.callLogs ?? 0} calls logged
                            </div>
                          </div>
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center whitespace-nowrap text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                              portal.callbackSecret
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                                : 'bg-amber-50 text-amber-700 border-amber-200/80'
                            }`}
                          >
                            {portal.callbackSecret ? 'HMAC Signed' : 'No Secret'}
                          </span>
                          {portal.fallbackOnMissed && (
                            <span className="inline-flex items-center whitespace-nowrap text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200/80">
                              Missed Fallback
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 whitespace-nowrap">
                          <Volume2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{portal.defaultVoice || 'Polly.Aditi'}</span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 mt-1.5">
                          {portal.defaultLanguage || 'en-IN'}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 max-w-[260px]">
                        {rules.length ? (
                          <div className="space-y-1.5">
                            {rules.map((r) => (
                              <div
                                key={r.digit}
                                className="flex items-center gap-1.5 text-xs text-slate-700 min-w-0"
                              >
                                <span className="inline-flex items-center justify-center gap-0.5 min-w-[28px] px-1 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px] font-semibold text-slate-800 shrink-0">
                                  <Hash className="w-2.5 h-2.5 text-slate-500" />
                                  {r.digit}
                                </span>
                                <span className="truncate min-w-0" title={r.label}>
                                  {r.label}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">No keypad rules set</span>
                        )}
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="inline-flex items-center gap-1">
                          <code
                            className={`text-xs font-mono bg-slate-100 px-2 py-1 rounded-md text-slate-800 ${
                              revealed ? 'max-w-[165px] break-all whitespace-normal' : 'whitespace-nowrap'
                            }`}
                          >
                            {revealed ? portal.apiKey : maskApiKey(portal.apiKey)}
                          </code>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedIds((prev) => ({
                                ...prev,
                                [portal.id]: !prev[portal.id],
                              }))
                            }
                            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
                            title={revealed ? 'Hide API key' : 'Reveal API key'}
                          >
                            {revealed ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopy(portal.id, portal.apiKey)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-slate-100 shrink-0"
                            title="Copy x-api-key"
                          >
                            {copiedId === portal.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(portal)}
                          className={`inline-flex items-center whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                            portal.isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                          }`}
                        >
                          {portal.isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="pl-3 pr-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfigPortal(portal)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 whitespace-nowrap shrink-0 transition-colors"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                            <span>Voice &amp; Triggers</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSnippetPortal((prev) => (prev?.id === portal.id ? null : portal))
                            }
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 transition-colors"
                          >
                            <Code2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Code</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRotateKey(portal)}
                            className="inline-flex items-center justify-center p-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-100 shrink-0 transition-colors"
                            title="Rotate API Key"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : loading ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    {Array.from({ length: 6 }).map((__, colIdx) => (
                      <td key={colIdx} className="px-3 py-4">
                        <div className="h-4 bg-slate-100 rounded w-20" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-xs text-slate-500">
                    {search
                      ? 'No portals match your search.'
                      : 'No portals registered yet.'}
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
          itemLabel="portals"
          onPageChange={setPage}
          onLimitChange={(nextLimit) => {
            setPage(1);
            setLimit(nextLimit);
          }}
        />
      </div>

      {snippetPortal && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 capitalize truncate">
                {snippetPortal.name} — Axios Trigger Code
              </h2>
              <p className="text-xs text-slate-500">
                Uses {snippetPortal.defaultVoice} ({snippetPortal.defaultLanguage}) and this
                portal&apos;s keypad trigger rules
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void handleCopy(`snippet-${snippetPortal.id}`, buildPortalSnippet(snippetPortal))
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700"
              >
                {copiedId === `snippet-${snippetPortal.id}` ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedId === `snippet-${snippetPortal.id}` ? 'Copied' : 'Copy Code'}
              </button>
              <button
                type="button"
                onClick={() => setSnippetPortal(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
            {buildPortalSnippet(snippetPortal)}
          </pre>
        </div>
      )}

      <PortalConfigDrawer
        portal={configPortal}
        onClose={() => setConfigPortal(null)}
        onSaved={(updated) => {
          setPortals((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
          setConfigPortal((prev) => (prev?.id === updated.id ? updated : prev));
        }}
      />
    </div>
  );
}
