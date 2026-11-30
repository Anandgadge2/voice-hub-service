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
                  { id: 'voice', label: 'Voice & Dynamic Script', icon: Volume2 },
                  { id: 'keypad', label: `Keypad Rules (${dtmfActions.length})`, icon: Hash },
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
                  <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-indigo-50/50 border border-indigo-200/70 hover:bg-indigo-50/80 transition-colors cursor-pointer">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900">
                        Always Use This Voice for Portal Calls
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                        Overrides any hardcoded <code className="font-mono">voice</code> sent by the portal&apos;s API payload so changes here apply immediately.
                      </div>
                    </div>
                    <div className="relative inline-flex items-center shrink-0">
                      <input
                        type="checkbox"
                        checked={enforcePortalVoice}
                        onChange={(e) => setEnforcePortalVoice(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-indigo-500/25 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600" />
                    </div>
                  </label>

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
                  <label className="text-xs font-semibold text-slate-900">
                    Dynamic Spoken Script Template
                  </label>
                  <span className="text-[11px] font-mono text-indigo-700 px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200/70">
                    ~{estimatedSeconds}s TTS speech
                  </span>
                </div>

                <textarea
                  ref={scriptRef}
                  rows={5}
                  value={defaultScript}
                  onChange={(e) => setDefaultScript(e.target.value)}
                  placeholder="Hello {{adminName}}. New {{departmentName}} grievance received from {{citizenName}}. Press 1 to acknowledge..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50/40 focus:bg-white leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors"
                />

                <div className="space-y-1.5">
                  <div className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-indigo-500 shrink-0" />
                    <span>Click to insert variable at cursor:</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SCRIPT_VARIABLE_CHIPS.map((chip) => (
                      <button
                        key={chip.token}
                        type="button"
                        onClick={() => insertVariableToken(chip.token)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-indigo-50/80 text-indigo-700 border border-indigo-200/80 hover:bg-indigo-100 hover:border-indigo-300 transition-colors"
                      >
                        {chip.token}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-900 text-slate-100 space-y-2 border border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                      Live TTS Preview
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-emerald-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      {defaultVoice} · {effectivePlivoLanguage}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-200">{previewText}</p>
                </div>
              </div>
            </div>
          )}

          {tab === 'keypad' && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      Phone Keypad Map (Click a key to edit or assign)
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Mapped keys show in indigo; unmapped keys create a new rule on click.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => addRuleForDigit()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Key
                  </button>
                </div>

                <div className="grid grid-cols-6 sm:grid-cols-12 gap-2">
                  {KEYPAD_KEYS.map((key) => {
                    const idx = dtmfActions.findIndex((r) => r.digit === key);
                    const mapped = idx !== -1;
                    const isSelected = mapped && idx === activeRuleIndex;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          if (mapped) {
                            setActiveRuleIndex(idx);
                          } else {
                            addRuleForDigit(key);
                          }
                        }}
                        title={mapped ? `Edit Key ${key}: ${dtmfActions[idx]?.label}` : `Map Key ${key}`}
                        className={`h-10 rounded-xl font-mono text-xs font-semibold border transition-all ${
                          isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm ring-2 ring-indigo-500/25'
                            : mapped
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                              : 'bg-slate-50/70 text-slate-500 border-slate-200 hover:bg-white hover:border-indigo-300 hover:text-indigo-600'
                        }`}
                      >
                        {key}
                      </button>
                    );
                  })}
                </div>
              </div>

              {dtmfActions.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white border border-dashed border-slate-300 text-xs text-slate-500 text-center">
                  No keypad rules configured yet. Click any key above or <strong>Add Key</strong>.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {dtmfActions.map((rule, idx) => (
                      <button
                        key={`${rule.digit}-${idx}`}
                        type="button"
                        onClick={() => setActiveRuleIndex(idx)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                          idx === activeRuleIndex
                            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <span className="font-mono font-bold">#{rule.digit}</span>
                        <span className="truncate max-w-[160px]">{rule.label}</span>
                      </button>
                    ))}
                  </div>

                  {activeRule && (
                    <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-4">
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-700">Caller presses</span>
                          <select
                            value={activeRule.digit}
                            onChange={(e) => updateRule(activeRuleIndex, { digit: e.target.value })}
                            className="px-2.5 py-1 text-xs font-mono font-semibold rounded-lg border border-indigo-200 bg-indigo-50/50 text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                          >
                            {KEYPAD_KEYS.map((k) => (
                              <option key={k} value={k}>
                                Key {k}
                              </option>
                            ))}
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeRule(activeRuleIndex)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Action Type
                          </label>
                          <select
                            value={activeRule.actionType}
                            onChange={(e) => {
                              const nextType = e.target.value as DtmfActionRule['actionType'];
                              updateRule(activeRuleIndex, {
                                actionType: nextType,
                                fireWebhook: nextType === 'REPEAT' ? false : activeRule.fireWebhook ?? true,
                              });
                            }}
                            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                          >
                            {ACTION_TYPE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Action Label
                          </label>
                          <input
                            type="text"
                            required
                            value={activeRule.label}
                            onChange={(e) => updateRule(activeRuleIndex, { label: e.target.value })}
                            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Action Key (Plug &amp; Play Identifier)
                          </label>
                          <input
                            type="text"
                            value={activeRule.actionKey || ''}
                            onChange={(e) => updateRule(activeRuleIndex, { actionKey: e.target.value })}
                            placeholder="e.g. send_direct_link_email_inapp"
                            className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Override Webhook URL (Optional)
                          </label>
                          <input
                            type="url"
                            value={activeRule.targetUrl || ''}
                            onChange={(e) => updateRule(activeRuleIndex, { targetUrl: e.target.value })}
                            placeholder="Uses Default Callback URL if blank"
                            className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Voice Confirmation Spoken Back (supports &#123;&#123;variables&#125;&#125;)
                        </label>
                        <input
                          type="text"
                          required
                          value={activeRule.spokenReply}
                          onChange={(e) => updateRule(activeRuleIndex, { spokenReply: e.target.value })}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Custom Action Payload JSON (Sent to Portal as actionPayload)
                        </label>
                        <textarea
                          rows={3}
                          value={payloadDrafts[activeRuleIndex] ?? ''}
                          onChange={(e) => updatePayloadDraft(activeRuleIndex, e.target.value)}
                          placeholder='{"channels": ["email", "in_app"]}'
                          className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                        {payloadErrors[activeRuleIndex] && (
                          <div className="text-[11px] text-rose-600 mt-1">
                            {payloadErrors[activeRuleIndex]}
                          </div>
                        )}
                      </div>

                      <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={activeRule.fireWebhook !== false}
                          disabled={activeRule.actionType === 'REPEAT'}
                          onChange={(e) =>
                            updateRule(activeRuleIndex, { fireWebhook: e.target.checked })
                          }
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>Dispatch webhook callback to portal when this key is pressed</span>
                      </label>
                    </div>
                  )}
                </div>
              )}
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
