'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Hash,
  KeyRound,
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

  useEffect(() => {
    if (!portal) return;
    setTab('voice');
    setDefaultLanguage(portal.defaultLanguage || 'en-IN');
    setDefaultVoice(portal.defaultVoice || 'Polly.Aditi');
    setDefaultCallbackUrl(portal.defaultCallbackUrl || '');
    setDefaultScript(portal.defaultScript || '');
    setFallbackOnMissed(portal.fallbackOnMissed ?? true);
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
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [portal, onClose]);

  const previewText = useMemo(() => renderPreviewScript(defaultScript), [defaultScript]);
  const estimatedSeconds = useMemo(() => {
    const words = previewText.split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 2.3));
  }, [previewText]);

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

  const insertVariableToken = (token: string) => {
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
        setPayloadErrors((prev) => ({ ...prev, [index]: 'Must be a JSON object, e.g. {"ack": true}' }));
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
        defaultLanguage,
        defaultVoice,
        defaultCallbackUrl: defaultCallbackUrl.trim() || null,
        defaultScript: defaultScript.trim() || null,
        fallbackOnMissed,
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
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSave(e)}
        className="w-full max-w-[740px] bg-slate-50 h-full border-l border-slate-200 flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-white border-b border-slate-200/80 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white font-semibold text-sm flex items-center justify-center shrink-0 shadow-xs uppercase">
              {portal.name.slice(0, 1)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900 capitalize truncate">
                  {portal.name}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200/80 whitespace-nowrap shrink-0">
                  Plug &amp; Play Config
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap shrink-0 ${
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
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0 transition-colors"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-3 bg-white border-b border-slate-200/80 shrink-0 overflow-x-auto">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/60 gap-1">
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
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-indigo-600' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          {tab === 'voice' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                  <div className="sm:col-span-5">
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Default Language
                    </label>
                    <select
                      value={defaultLanguage}
                      onChange={(e) => setDefaultLanguage(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    >
                      {LANGUAGE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-7">
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Default Voice
                    </label>
                    <select
                      value={defaultVoice}
                      onChange={(e) => setDefaultVoice(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white truncate focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    >
                      {PLIVO_VOICE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Default Callback URL
                  </label>
                  <input
                    type="url"
                    value={defaultCallbackUrl}
                    onChange={(e) => setDefaultCallbackUrl(e.target.value)}
                    placeholder="https://portal.example.com/api/webhooks/voice-hub"
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors"
                  />
                </div>

                <label className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80 hover:bg-slate-100/70 transition-colors cursor-pointer">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900">
                      Notify Portal on Missed / Unanswered Calls (call.missed)
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                      When Plivo returns NO_ANSWER or FAILED with no keypad press, fire a fallback webhook so the portal can log or send an alternative alert.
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

              <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-800">
                    Dynamic Spoken Script Template
                  </label>
                  <span className="text-[11px] font-mono text-indigo-700 px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200/70">
                    ~{estimatedSeconds}s TTS speech
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={defaultScript}
                  onChange={(e) => setDefaultScript(e.target.value)}
                  placeholder="Hello {{adminName}}. New {{departmentName}} grievance received from {{citizenName}}. Press 1 to acknowledge..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
                <div className="space-y-1.5">
                  <div className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-indigo-500 shrink-0" />
                    <span>Insert variable:</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SCRIPT_VARIABLE_CHIPS.map((chip) => (
                      <button
                        key={chip.token}
                        type="button"
                        onClick={() => insertVariableToken(chip.token)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-indigo-50/80 text-indigo-700 border border-indigo-200/80 hover:bg-indigo-100 transition-colors"
                      >
                        {chip.token}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-900 text-slate-100 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                      Live TTS Preview (Sample Variables)
                    </span>
                    <span className="text-[10px] font-mono text-emerald-400">Ready</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-100">{previewText}</p>
                </div>
              </div>
            </div>
          )}

          {tab === 'keypad' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      Phone Keypad Map (Click a key to edit or assign)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Mapped keys show in indigo; unmapped keys create a new rule on click.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => addRuleForDigit()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Key
                  </button>
                </div>

                <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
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
                        className={`h-9 rounded-lg font-mono text-xs font-semibold border transition-all ${
                          isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                            : mapped
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                              : 'bg-white text-slate-500 border-slate-200 hover:border-indigo-300 hover:text-indigo-600'
                        }`}
                      >
                        {key}
                      </button>
                    );
                  })}
                </div>
              </div>

              {dtmfActions.length === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-slate-300 text-xs text-slate-500 text-center">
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
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                          idx === activeRuleIndex
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <span className="font-mono font-bold">#{rule.digit}</span>
                        <span className="truncate max-w-[140px]">{rule.label}</span>
                      </button>
                    ))}
                  </div>

                  {activeRule && (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-700">Caller presses</span>
                          <select
                            value={activeRule.digit}
                            onChange={(e) => updateRule(activeRuleIndex, { digit: e.target.value })}
                            className="px-2.5 py-1 text-xs font-mono font-semibold rounded-md border border-indigo-200 bg-white text-indigo-700"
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
                          className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                            className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-white"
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
                            className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Action Key (Plug &amp; Play Identifier)
                          </label>
                          <input
                            type="text"
                            value={activeRule.actionKey || ''}
                            onChange={(e) => updateRule(activeRuleIndex, { actionKey: e.target.value })}
                            placeholder="e.g. send_direct_link_email_inapp"
                            className="w-full px-2.5 py-2 text-xs font-mono rounded-lg border border-slate-200 bg-white"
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
                            className="w-full px-2.5 py-2 text-xs font-mono rounded-lg border border-slate-200 bg-white"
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
                          className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-white"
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
                          className="w-full px-2.5 py-2 text-xs font-mono rounded-lg border border-slate-200 bg-white"
                        />
                        {payloadErrors[activeRuleIndex] && (
                          <div className="text-[11px] text-rose-600 mt-1">
                            {payloadErrors[activeRuleIndex]}
                          </div>
                        )}
                      </div>

                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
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
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <KeyRound className="w-3.5 h-3.5 text-indigo-600" />
                  Inbound API Key (x-api-key)
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-mono text-slate-800 truncate">
                    {revealKey ? portal.apiKey : `${portal.apiKey.slice(0, 12)}••••••••••••${portal.apiKey.slice(-4)}`}
                  </code>
                  <button
                    type="button"
                    onClick={() => setRevealKey((p) => !p)}
                    className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                  >
                    {revealKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyText('apiKey', portal.apiKey)}
                    className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-indigo-600"
                  >
                    {copiedField === 'apiKey' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                    Outbound Webhook HMAC Secret (X-VoiceHub-Signature)
                  </div>
                  <button
                    type="button"
                    disabled={rotatingSecret}
                    onClick={() => void handleRotateSecret()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                  >
                    <RotateCw className={`w-3 h-3 ${rotatingSecret ? 'animate-spin' : ''}`} />
                    {portal.callbackSecret ? 'Rotate Secret' : 'Generate Secret'}
                  </button>
                </div>
                {portal.callbackSecret ? (
                  <div className="flex items-center gap-2">
                    <code className="flex-1 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-mono text-slate-800 truncate">
                      {revealSecret
                        ? portal.callbackSecret
                        : `${portal.callbackSecret.slice(0, 12)}••••••••••••${portal.callbackSecret.slice(-4)}`}
                    </code>
                    <button
                      type="button"
                      onClick={() => setRevealSecret((p) => !p)}
                      className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                    >
                      {revealSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyText('callbackSecret', portal.callbackSecret || '')}
                      className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-indigo-600"
                    >
                      {copiedField === 'callbackSecret' ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                ) : (
                  <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                    No callback secret set yet. Click <strong>Generate Secret</strong> so Voice Hub signs callbacks with <code className="font-mono">X-VoiceHub-Signature</code>.
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700">
                  Callback Payload Sent to Portal on Key Press
                </div>
                <pre className="p-3.5 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
                  {sampleCallbackPreview}
                </pre>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-slate-500">
            Changes apply immediately to all new calls for <strong className="capitalize">{portal.name}</strong>
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap"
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
