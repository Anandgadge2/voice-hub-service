'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Hash, PhoneOutgoing, Sparkles } from 'lucide-react';
import {
  fetchPortals,
  fetchSettings,
  getApiErrorMessage,
  getCachedPortals,
  getCachedSettings,
  triggerTestCall,
  type CallLogItem,
  type PortalItem,
} from '@/lib/api';
import {
  getCompatibleLanguage,
  LANGUAGE_OPTIONS,
  PLIVO_VOICE_OPTIONS,
} from '@/lib/voices';

interface PresetConfig {
  id: string;
  title: string;
  subtitle: string;
  portalHint: string;
  phone: string;
  language: string;
  voice: string;
  referenceId: string;
  message: string;
  variablesJson: string;
}

const LOCAL_TEST_CALLBACK_URL = `${(
  process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080'
).replace(/\/+$/, '')}/webhooks/test-callback`;

const PRESETS: PresetConfig[] = [
  {
    id: 'grievance',
    title: 'Grievance: Prabhu Das',
    subtitle: 'WhatsApp Grievance Portal (MongoDB ObjectId)',
    portalHint: 'grievance',
    phone: '+919876543210',
    language: 'en-IN',
    voice: 'Polly.Aditi',
    referenceId: '65f0c1e8a1b2c3d4e5f60789',
    message:
      'Hello {{adminName}}. New {{departmentName}} grievance received from {{citizenName}}. Press 1 to acknowledge and receive details on WhatsApp. Press 2 to escalate to supervisor. Press 9 to repeat.',
    variablesJson: JSON.stringify(
      {
        adminName: 'Ramesh',
        departmentName: 'Water Supply',
        citizenName: 'Prabhu Das',
      },
      null,
      2
    ),
  },
  {
    id: 'jsgsmile',
    title: 'JSG SMILE: Vedanta 100 Bulbs',
    subtitle: 'JSG SMILE Procurement Portal (PostgreSQL ID)',
    portalHint: 'jsgsmile',
    phone: '+919876543210',
    language: 'en-IN',
    voice: 'Polly.Raveena',
    referenceId: '10482:42',
    message:
      'Hello {{sellerName}}. New {{methodStr}} opportunity published by {{buyerOrg}} for {{titleStr}}. Press 1 to receive the direct procurement link via email and portal alert. Press 2 to skip this tender. Press 9 to repeat.',
    variablesJson: JSON.stringify(
      {
        sellerName: 'Kalinga Traders',
        methodStr: 'Limited Tender',
        buyerOrg: 'Vedanta Limited',
        titleStr: '100 Light Bulbs',
      },
      null,
      2
    ),
  },
];

export default function TestCallerPage() {
  const cachedPortals = getCachedPortals()?.items ?? [];
  const cachedSettings = getCachedSettings();
  const firstPortal = cachedPortals[0];

  const [portals, setPortals] = useState<PortalItem[]>(cachedPortals);
  const [portalId, setPortalId] = useState(firstPortal?.id ?? '');
  const [phone, setPhone] = useState('+919876543210');
  const [language, setLanguage] = useState(firstPortal?.defaultLanguage || 'en-IN');
  const [voice, setVoice] = useState(
    firstPortal?.defaultVoice || cachedSettings?.plivoTtsVoice || 'Polly.Aditi'
  );
  const [referenceId, setReferenceId] = useState('65f0c1e8a1b2c3d4e5f60789');
  const [message, setMessage] = useState(firstPortal?.defaultScript || PRESETS[0].message);
  const [variablesJson, setVariablesJson] = useState(PRESETS[0].variablesJson);
  const [callbackUrl, setCallbackUrl] = useState(LOCAL_TEST_CALLBACK_URL);

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CallLogItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetchPortals()
      .then((res) => {
        setPortals(res.items);
        if (res.items.length > 0) {
          const first = res.items[0];
          setPortalId(first.id);
          if (first.defaultLanguage) setLanguage(first.defaultLanguage);
          if (first.defaultVoice) setVoice(first.defaultVoice);
          if (first.defaultScript) setMessage(first.defaultScript);
        }
      })
      .catch(() => {});
    void fetchSettings()
      .then((s) => {
        if (s.plivoTtsVoice) {
          setVoice((prev) => prev || s.plivoTtsVoice);
        }
      })
      .catch(() => {});
  }, []);

  const selectedPortal = useMemo(
    () => portals.find((p) => p.id === portalId),
    [portals, portalId]
  );

  const handlePortalChange = (nextId: string) => {
    setPortalId(nextId);
    const p = portals.find((item) => item.id === nextId);
    if (p) {
      setLanguage(p.defaultLanguage || 'en-IN');
      setVoice(p.defaultVoice || 'Polly.Aditi');
      if (p.defaultScript) {
        setMessage(p.defaultScript);
      }
    }
  };

  const applyPreset = (preset: PresetConfig) => {
    const matchedPortal = portals.find((p) =>
      p.name.toLowerCase().includes(preset.portalHint)
    );
    if (matchedPortal) {
      setPortalId(matchedPortal.id);
      setLanguage(matchedPortal.defaultLanguage || preset.language);
      setVoice(matchedPortal.defaultVoice || preset.voice);
    } else {
      setLanguage(preset.language);
      setVoice(preset.voice);
    }
    setPhone(preset.phone);
    setReferenceId(preset.referenceId);
    setMessage(preset.message);
    setVariablesJson(preset.variablesJson);
    setCallbackUrl(LOCAL_TEST_CALLBACK_URL);
    setResult(null);
    setError(null);
  };

  const parsedVariables = useMemo(() => {
    if (!variablesJson.trim()) return { value: undefined, error: null as string | null };
    try {
      const parsed = JSON.parse(variablesJson) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { value: undefined, error: 'Variables must be a JSON object' };
      }
      return {
        value: parsed as Record<string, string | number | boolean>,
        error: null as string | null,
      };
    } catch {
      return { value: undefined, error: 'Invalid JSON in variables' };
    }
  }, [variablesJson]);

  const jsonPreview = useMemo(
    () =>
      JSON.stringify(
        {
          phone,
          message,
          language,
          voice,
          variables: parsedVariables.value,
          reference_id: referenceId,
          callback_url: callbackUrl,
        },
        null,
        2
      ),
    [phone, message, language, voice, parsedVariables.value, referenceId, callbackUrl]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!portalId) {
      setError('Select a portal before placing a test call');
      return;
    }
    if (parsedVariables.error) {
      setError(parsedVariables.error);
      return;
    }
    setSubmitting(true);
    setError(null);
    setResult(null);
    try {
      const created = await triggerTestCall({
        portalId,
        phone,
        message,
        language,
        voice,
        variables: parsedVariables.value,
        referenceId,
        callbackUrl,
      });
      setResult(created);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to initiate test call'));
    } finally {
      setSubmitting(false);
    }
  };

  const activeRules = selectedPortal?.dtmfActions ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Live Test Caller</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Test any portal&apos;s mapped voice, dynamic script, and keypad trigger rules
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-7 min-w-0 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Portal</label>
              <select
                value={portalId}
                onChange={(e) => handlePortalChange(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                {portals.length === 0 && <option value="">No portals loaded</option>}
                {portals.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Language (Plivo TTS)
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                AI / TTS Voice
              </label>
              <select
                value={voice}
                onChange={(e) => {
                  const nextVoice = e.target.value;
                  setVoice(nextVoice);
                  setLanguage((prev) => getCompatibleLanguage(nextVoice, prev));
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                {PLIVO_VOICE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Target Phone (E.164)
              </label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+919876543210"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Reference ID
              </label>
              <input
                type="text"
                required
                value={referenceId}
                onChange={(e) => setReferenceId(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Call Script — Dynamic &lt;Speak&gt; Message (supports &#123;&#123;variables&#125;&#125;)
            </label>
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Template Variables JSON (Optional)
            </label>
            <textarea
              rows={3}
              value={variablesJson}
              onChange={(e) => setVariablesJson(e.target.value)}
              placeholder='{"citizenName": "Prabhu Das"}'
              className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            {parsedVariables.error && (
              <div className="text-[11px] text-rose-600 mt-1">{parsedVariables.error}</div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-700">
                Callback URL (DTMF Notification Target)
              </label>
              <button
                type="button"
                onClick={() => setCallbackUrl(LOCAL_TEST_CALLBACK_URL)}
                className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700"
              >
                Use Local Test Sink
              </button>
            </div>
            <input
              type="url"
              required
              value={callbackUrl}
              onChange={(e) => setCallbackUrl(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          {result && (
            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-semibold">Call queued successfully</div>
                <div className="font-mono mt-0.5 break-all">{result.id}</div>
              </div>
              <Link
                href="/calls"
                className="px-2.5 py-1 rounded bg-emerald-700 text-white font-medium shrink-0"
              >
                Inspect in Logs →
              </Link>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <PhoneOutgoing className="w-4 h-4" />
            {submitting ? 'Initiating Call...' : 'Place Outbound Call'}
          </button>
        </form>

        <div className="lg:col-span-5 min-w-0 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 min-w-0">
                <Hash className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span className="truncate">
                  Active Keypad Triggers ({selectedPortal?.name ?? '—'})
                </span>
              </div>
              <Link
                href="/portals"
                className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700 shrink-0"
              >
                Edit Rules →
              </Link>
            </div>

            {activeRules.length ? (
              <div className="space-y-2">
                {activeRules.map((rule) => (
                  <div
                    key={rule.digit}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1 min-w-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        Press {rule.digit} → {rule.label}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono text-[10px] shrink-0">
                        {rule.actionType}
                      </span>
                    </div>
                    <div className="text-slate-500 italic break-words">
                      &ldquo;{rule.spokenReply}&rdquo;
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-slate-500">
                No keypad rules configured for this portal. Pressing any digit will play the default
                confirmation.
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              1-Click Presets
            </div>
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className="w-full text-left p-3.5 rounded-lg border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 transition-colors"
              >
                <div className="text-sm font-semibold text-slate-900">{preset.title}</div>
                <div className="text-xs text-slate-500 mt-0.5">{preset.subtitle}</div>
              </button>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5 min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Live JSON Request Preview
            </div>
            <pre className="p-3.5 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono whitespace-pre-wrap break-words leading-relaxed max-w-full">
              {jsonPreview}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
