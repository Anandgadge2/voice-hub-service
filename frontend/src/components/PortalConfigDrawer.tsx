'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Globe,
  Hash,
  KeyRound,
  Link2,
  Mic,
  Plus,
  RotateCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { getApiErrorMessage, updatePortal, type PortalItem } from '@/lib/api';
import {
  ACTION_TYPE_OPTIONS,
  getCompatibleLanguage,
  getVoiceOption,
  LANGUAGE_OPTIONS,
  PLIVO_VOICE_OPTIONS,
  SCRIPT_VARIABLE_CHIPS,
  type DtmfActionRule,
} from '@/lib/voices';

interface PortalConfigDrawerProps {
  portal: PortalItem | null;
  onClose: () => void;
  onSaved: (updated: PortalItem) => void;
}

type DrawerTab = 'voice' | 'keypad' | 'security';

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'] as const;

function renderPreviewScript(template: string): string {
  if (!template.trim()) return 'No default script set yet.';
  const sampleMap: Record<string, string> = Object.fromEntries(
    SCRIPT_VARIABLE_CHIPS.map((c) => [c.token.replace(/[{}]/g, ''), c.sample])
  );
  return template
    .replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_m, key: string) => sampleMap[key] ?? `[${key}]`)
    .replace(/\s+/g, ' ')
    .trim();
}

export function PortalConfigDrawer({ portal, onClose, onSaved }: PortalConfigDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>('voice');
  const [defaultLanguage, setDefaultLanguage] = useState('en-IN');
  const [defaultVoice, setDefaultVoice] = useState('Polly.Aditi');
  const [defaultCallbackUrl, setDefaultCallbackUrl] = useState('');
  const [defaultScript, setDefaultScript] = useState('');
  const [fallbackOnMissed, setFallbackOnMissed] = useState(true);
  const [enforcePortalVoice, setEnforcePortalVoice] = useState(true);
  const [dtmfActions, setDtmfActions] = useState<DtmfActionRule[]>([]);
  const [payloadDrafts, setPayloadDrafts] = useState<Record<number, string>>({});
  const [payloadErrors, setPayloadErrors] = useState<Record<number, string>>({});
  const [activeRuleIndex, setActiveRuleIndex] = useState<number>(0);

  const [saving, setSaving] = useState(false);
  const [rotatingSecret, setRotatingSecret] = useState(false);
  const [revealKey, setRevealKey] = useState(false);
  const [revealSecret, setRevealSecret] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const scriptRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!portal) return;
    setTab('voice');
    const nextVoice = portal.defaultVoice || 'Polly.Aditi';
    setDefaultVoice(nextVoice);
    setDefaultLanguage(portal.defaultLanguage || getCompatibleLanguage(nextVoice, 'en-IN'));
    setDefaultCallbackUrl(portal.defaultCallbackUrl || '');
    setDefaultScript(portal.defaultScript || '');
    setFallbackOnMissed(portal.fallbackOnMissed ?? true);
    setEnforcePortalVoice(portal.enforcePortalVoice ?? true);
    const rules = Array.isArray(portal.dtmfActions) ? portal.dtmfActions : [];
    setDtmfActions(rules);
    const drafts: Record<number, string> = {};
    rules.forEach((r, idx) => {
      drafts[idx] = r.callbackPayload ? JSON.stringify(r.callbackPayload, null, 2) : '';
    });
    setPayloadDrafts(drafts);
    setPayloadErrors({});
    setActiveRuleIndex(0);
    setError(null);
  }, [portal]);

  useEffect(() => {
    if (!portal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [portal, onClose]);

  const previewText = useMemo(() => renderPreviewScript(defaultScript), [defaultScript]);
  const estimatedSeconds = useMemo(() => {
    const words = previewText.split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 2.3));
  }, [previewText]);

  const selectedVoiceOption = useMemo(() => getVoiceOption(defaultVoice), [defaultVoice]);
  const effectivePlivoLanguage = useMemo(
    () => getCompatibleLanguage(defaultVoice, defaultLanguage),
    [defaultVoice, defaultLanguage]
  );

  const activeRule = dtmfActions[activeRuleIndex];
  const portalName = portal?.name ?? 'portal';
  const sampleCallbackPreview = useMemo(() => {
    const rule = activeRule ?? dtmfActions[0];
    return JSON.stringify(
      {
        event: 'call.dtmf',
        callId: 'uuid-call-id',
        referenceId: 'RECORD_ID',
        portalName,
        phone: '+919876543210',
        digitPressed: rule?.digit ?? '1',
        actionType: rule?.actionType ?? 'CALLBACK_WEBHOOK',
        actionLabel: rule?.label ?? 'Action',
        actionKey: rule?.actionKey || null,
        actionPayload: rule?.callbackPayload ?? null,
        metadata: { userId: 42 },
      },
      null,
      2
    );
  }, [activeRule, dtmfActions, portalName]);

  if (!portal) return null;

  const copyText = async (field: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1800);
  };

  const handleVoiceChange = (nextVoice: string) => {
    setDefaultVoice(nextVoice);
    setDefaultLanguage((prev) => getCompatibleLanguage(nextVoice, prev));
  };

  const insertVariableToken = (token: string) => {
    const el = scriptRef.current;
    if (el && typeof el.selectionStart === 'number' && typeof el.selectionEnd === 'number') {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const before = defaultScript.slice(0, start);
      const after = defaultScript.slice(end);
      const prefix = before && !/\s$/.test(before) ? ' ' : '';
      const suffix = after && !/^\s/.test(after) ? ' ' : '';
      const next = `${before}${prefix}${token}${suffix}${after}`;
      setDefaultScript(next);
      requestAnimationFrame(() => {
        el.focus();
        const cursor = before.length + prefix.length + token.length;
        el.setSelectionRange(cursor, cursor);
      });
      return;
    }
    setDefaultScript((prev) => {
      const spacer = prev && !prev.endsWith(' ') ? ' ' : '';
      return `${prev}${spacer}${token}`;
    });
  };

  const addRuleForDigit = (digit?: string) => {
    const used = new Set(dtmfActions.map((r) => r.digit));
    const chosenDigit =
      digit && !used.has(digit)
        ? digit
        : KEYPAD_KEYS.find((d) => !used.has(d));
    if (!chosenDigit) return;

    const nextIndex = dtmfActions.length;
    setDtmfActions((prev) => [
      ...prev,
      {
        digit: chosenDigit,
        label: chosenDigit === '9' ? 'Repeat Message' : `Key ${chosenDigit} Action`,
        actionType: chosenDigit === '9' ? 'REPEAT' : 'CALLBACK_WEBHOOK',
        actionKey: chosenDigit === '9' ? 'repeat_prompt' : `key_${chosenDigit}_action`,
        spokenReply:
          chosenDigit === '9'
            ? 'Repeating the message.'
            : 'Thank you. Your request has been processed.',
        targetUrl: '',
        callbackPayload: null,
        fireWebhook: chosenDigit !== '9',
      },
    ]);
    setPayloadDrafts((prev) => ({ ...prev, [nextIndex]: '' }));
    setActiveRuleIndex(nextIndex);
    setTab('keypad');
  };

  const updateRule = (index: number, patch: Partial<DtmfActionRule>) => {
    setDtmfActions((prev) =>
      prev.map((rule, i) => (i === index ? { ...rule, ...patch } : rule))
    );
  };

  const updatePayloadDraft = (index: number, raw: string) => {
    setPayloadDrafts((prev) => ({ ...prev, [index]: raw }));
    if (!raw.trim()) {
      setPayloadErrors((prev) => {
        const next = { ...prev };
        delete next[index];
        return next;
      });
      updateRule(index, { callbackPayload: null });
      return;
    }
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setPayloadErrors((prev) => ({
          ...prev,
          [index]: 'Must be a JSON object, e.g. {"ack": true}',
        }));
        return;
      }
      setPayloadErrors((prev) => {
        const next = { ...prev };
        delete next[index];
        return next;
      });
      updateRule(index, { callbackPayload: parsed as Record<string, unknown> });
    } catch {
      setPayloadErrors((prev) => ({ ...prev, [index]: 'Invalid JSON syntax' }));
    }
  };

  const removeRule = (index: number) => {
    setDtmfActions((prev) => prev.filter((_, i) => i !== index));
    setPayloadDrafts((prev) => {
      const rebuilt: Record<number, string> = {};
      Object.entries(prev)
        .map(([k, v]) => [Number(k), v] as const)
        .filter(([k]) => k !== index)
        .forEach(([k, v]) => {
          rebuilt[k > index ? k - 1 : k] = v;
        });
      return rebuilt;
    });
    setPayloadErrors({});
    setActiveRuleIndex((prev) => Math.max(0, Math.min(prev, dtmfActions.length - 2)));
  };

  const handleRotateSecret = async () => {
    setRotatingSecret(true);
    setError(null);
    try {
      const updated = await updatePortal(portal.id, { rotateCallbackSecret: true });
      onSaved(updated);
      setRevealSecret(true);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to rotate callback secret'));
    } finally {
      setRotatingSecret(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (Object.keys(payloadErrors).length > 0) {
      setTab('keypad');
      setError('Fix the invalid JSON in your keypad rule payload before saving.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await updatePortal(portal.id, {
        defaultLanguage: effectivePlivoLanguage,
        defaultVoice,
        defaultCallbackUrl: defaultCallbackUrl.trim() || null,
        defaultScript: defaultScript.trim() || null,
        fallbackOnMissed,
        enforcePortalVoice,
        dtmfActions,
      });
      onSaved(updated);
      onClose();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to save portal voice & trigger configuration'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-md modal-backdrop-enter"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="portal-config-dialog-title"
    >
      <form
        onSubmit={(e) => void handleSave(e)}
        className="w-full max-w-4xl max-h-[90vh] rounded-3xl bg-slate-50 shadow-[0_28px_80px_-16px_rgba(15,23,42,0.45)] ring-1 ring-slate-900/10 flex flex-col overflow-hidden modal-dialog-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1 w-full bg-gradient-to-r from-indigo-600 via-violet-500 to-sky-500 shrink-0" />

        <div className="px-6 pt-5 pb-4 bg-white border-b border-slate-200/80 shrink-0 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 text-white font-semibold text-base flex items-center justify-center shrink-0 shadow-md shadow-indigo-600/20 uppercase">
                {portal.name.slice(0, 1)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="portal-config-dialog-title"
                    className="text-lg font-semibold text-slate-900 tracking-tight capitalize truncate"
                  >
                    {portal.name}
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200/80 whitespace-nowrap shrink-0">
                    Plug &amp; Play Config
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap shrink-0 ${
                      portal.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        portal.isActive ? 'bg-emerald-500' : 'bg-slate-400'
                      }`}
                    />
                    {portal.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Configure TTS voice, dynamic &#123;&#123;variable&#125;&#125; script, keypad rules (1, 2, 3...), and webhook security
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0 transition-colors"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="overflow-x-auto -mx-1 px-1">
            <div className="inline-flex p-1 rounded-xl bg-slate-100/90 border border-slate-200/70 gap-1">
              {(
                [
                  { id: 'voice', label: 'Telephony & Fallback', icon: Volume2 },
                  { id: 'keypad', label: 'Keypad Rules', icon: Hash },
                  { id: 'security', label: 'Webhook & Plug-n-Play', icon: ShieldCheck },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-all ${
                      active
                        ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        active ? 'text-indigo-600' : 'text-slate-400'
                      }`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          {tab === 'voice' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-6 bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-4">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <Mic className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Voice &amp; Telephony Routing</span>
                  </div>
                  {selectedVoiceOption && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                      {selectedVoiceOption.gender} · {selectedVoiceOption.region}
                    </span>
                  )}
                </div>

                <div className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Default Voice
                    </label>
                    <select
                      value={defaultVoice}
                      onChange={(e) => handleVoiceChange(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-shadow"
                    >
                      {PLIVO_VOICE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1.5">
                      <Globe className="w-3.5 h-3.5 text-slate-400" />
                      <span>Default Language</span>
                    </label>
                    <select
                      value={effectivePlivoLanguage}
                      onChange={(e) => setDefaultLanguage(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-shadow"
                    >
                      {LANGUAGE_OPTIONS.map((opt) => {
                        const supported =
                          !selectedVoiceOption || selectedVoiceOption.languages.includes(opt.value);
                        return (
                          <option key={opt.value} value={opt.value} disabled={!supported}>
                            {opt.label}
                            {!supported ? ' (Unsupported by selected voice)' : ''}
                          </option>
                        );
                      })}
                    </select>
                    {selectedVoiceOption && !selectedVoiceOption.languages.includes('en-IN') && (
                      <p className="text-[11px] text-indigo-600 mt-1.5">
                        Plivo requires <strong>{effectivePlivoLanguage}</strong> for{' '}
                        <code className="font-mono">{defaultVoice}</code> so the call uses this exact voice.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1.5">
                      <Link2 className="w-3.5 h-3.5 text-slate-400" />
                      <span>Default Callback URL</span>
                    </label>
                    <input
                      type="url"
                      value={defaultCallbackUrl}
                      onChange={(e) => setDefaultCallbackUrl(e.target.value)}
                      placeholder="https://portal.example.com/api/webhooks/voice-hub"
                      className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-2.5 pt-1">
                  <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-slate-50/90 border border-slate-200/80 hover:bg-slate-100/70 transition-colors cursor-pointer">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900">
                        Missed / Unanswered Call Fallback (call.missed)
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                        Fire a fallback webhook when Plivo returns NO_ANSWER or FAILED with no keypad press.
                      </div>
                    </div>
                    <div className="relative inline-flex items-center shrink-0">
                      <input
                        type="checkbox"
                        checked={fallbackOnMissed}
                        onChange={(e) => setFallbackOnMissed(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-indigo-500/25 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600" />
                    </div>
                  </label>
                </div>
              </div>

              <div className="lg:col-span-6 bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-3.5">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Spoken Scripts &amp; Templates</span>
                  </div>
                  <span className="text-[11px] font-medium text-emerald-700 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/70">
                    Managed by Client Portal
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Spoken scripts, bilingual templates, and trigger rules are configured directly in{' '}
                  <span className="font-semibold text-slate-800">{portal.name}</span> and passed per-call
                  via the Voice Hub API.
                </p>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1.5 text-[11px] text-slate-600">
                  <div className="font-semibold text-slate-800">How Voice Hub handles calls:</div>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>Uses the <code className="font-mono text-slate-800">voice</code>, <code className="font-mono text-slate-800">language</code>, and <code className="font-mono text-slate-800">message</code> sent by the portal.</li>
                    <li>Falls back to the Default Voice &amp; Language on the left only if omitted.</li>
                    <li>Routes call status and <code className="font-mono text-slate-800">call.missed</code> events to the Default Callback URL.</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {tab === 'keypad' && (
            <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <Hash className="w-3.5 h-3.5 text-indigo-600" />
                  <span>DTMF Keypad Rules &amp; Actions</span>
                </div>
                <span className="text-[11px] font-medium text-emerald-700 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/70">
                  Managed by Client Portal
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Keypad rules (e.g., Press 1 for WhatsApp, Press 2 to Escalate) and their business actions
                are configured in <span className="font-semibold text-slate-800">{portal.name}</span> and
                sent per-call via <code className="font-mono text-slate-800">dtmf_actions</code>.
              </p>
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-[11px] text-slate-600">
                When a caller presses a key, Voice Hub plays the portal&apos;s spoken reply and dispatches
                the pressed digit to <span className="font-semibold text-slate-800">{portal.name}</span>&apos;s
                Default Callback URL so the portal executes the action.
              </div>
            </div>
          )}
                              {tab === 'security' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <KeyRound className="w-3.5 h-3.5 text-indigo-600" />
                    Inbound API Key (x-api-key)
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 truncate">
                      {revealKey
                        ? portal.apiKey
                        : `${portal.apiKey.slice(0, 12)}••••••••••••${portal.apiKey.slice(-4)}`}
                    </code>
                    <button
                      type="button"
                      onClick={() => setRevealKey((p) => !p)}
                      className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 transition-colors"
                    >
                      {revealKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyText('apiKey', portal.apiKey)}
                      className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-indigo-600 transition-colors"
                    >
                      {copiedField === 'apiKey' ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 truncate">
                      <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span className="truncate">Outbound HMAC Secret</span>
                    </div>
                    <button
                      type="button"
                      disabled={rotatingSecret}
                      onClick={() => void handleRotateSecret()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-50 shrink-0 transition-colors"
                    >
                      <RotateCw className={`w-3 h-3 ${rotatingSecret ? 'animate-spin' : ''}`} />
                      {portal.callbackSecret ? 'Rotate' : 'Generate'}
                    </button>
                  </div>
                  {portal.callbackSecret ? (
                    <div className="flex items-center gap-2">
                      <code className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 truncate">
                        {revealSecret
                          ? portal.callbackSecret
                          : `${portal.callbackSecret.slice(0, 12)}••••••••••••${portal.callbackSecret.slice(-4)}`}
                      </code>
                      <button
                        type="button"
                        onClick={() => setRevealSecret((p) => !p)}
                        className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 transition-colors"
                      >
                        {revealSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyText('callbackSecret', portal.callbackSecret || '')}
                        className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-indigo-600 transition-colors"
                      >
                        {copiedField === 'callbackSecret' ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                      No callback secret set yet. Click <strong>Generate</strong> so Voice Hub signs callbacks with{' '}
                      <code className="font-mono">X-VoiceHub-Signature</code>.
                    </div>
                  )}
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-2.5">
                <div className="text-xs font-semibold text-slate-800">
                  Callback Payload Sent to Portal on Key Press
                </div>
                <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
                  {sampleCallbackPreview}
                </pre>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-slate-500">
            Changes apply immediately to all new calls for{' '}
            <strong className="capitalize text-slate-800">{portal.name}</strong>
          </span>
          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 whitespace-nowrap transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm shadow-indigo-600/20 disabled:opacity-50 whitespace-nowrap transition-all"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
