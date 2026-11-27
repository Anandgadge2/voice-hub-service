'use client';

import { useEffect, useState } from 'react';
import { Hash, Plus, Save, Trash2, Volume2, X } from 'lucide-react';
import { getApiErrorMessage, updatePortal, type PortalItem } from '@/lib/api';
import {
  ACTION_TYPE_OPTIONS,
  LANGUAGE_OPTIONS,
  PLIVO_VOICE_OPTIONS,
  type DtmfActionRule,
} from '@/lib/voices';

interface PortalConfigDrawerProps {
  portal: PortalItem | null;
  onClose: () => void;
  onSaved: (updated: PortalItem) => void;
}

export function PortalConfigDrawer({ portal, onClose, onSaved }: PortalConfigDrawerProps) {
  const [defaultLanguage, setDefaultLanguage] = useState('en-IN');
  const [defaultVoice, setDefaultVoice] = useState('Polly.Aditi');
  const [defaultCallbackUrl, setDefaultCallbackUrl] = useState('');
  const [defaultScript, setDefaultScript] = useState('');
  const [dtmfActions, setDtmfActions] = useState<DtmfActionRule[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!portal) return;
    setDefaultLanguage(portal.defaultLanguage || 'en-IN');
    setDefaultVoice(portal.defaultVoice || 'Polly.Aditi');
    setDefaultCallbackUrl(portal.defaultCallbackUrl || '');
    setDefaultScript(portal.defaultScript || '');
    setDtmfActions(Array.isArray(portal.dtmfActions) ? portal.dtmfActions : []);
    setError(null);
  }, [portal]);

  if (!portal) return null;

  const addRule = () => {
    const used = new Set(dtmfActions.map((r) => r.digit));
    const nextDigit = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].find(
      (d) => !used.has(d)
    );
    if (!nextDigit) return;
    setDtmfActions((prev) => [
      ...prev,
      {
        digit: nextDigit,
        label: `Key ${nextDigit} Action`,
        actionType: 'CALLBACK_WEBHOOK',
        spokenReply: 'Thank you. Your request has been processed.',
        targetUrl: '',
      },
    ]);
  };

  const updateRule = (index: number, patch: Partial<DtmfActionRule>) => {
    setDtmfActions((prev) =>
      prev.map((rule, i) => (i === index ? { ...rule, ...patch } : rule))
    );
  };

  const removeRule = (index: number) => {
    setDtmfActions((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const updated = await updatePortal(portal.id, {
        defaultLanguage,
        defaultVoice,
        defaultCallbackUrl: defaultCallbackUrl.trim() || null,
        defaultScript: defaultScript.trim() || null,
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
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35" onClick={onClose}>
      <form
        onSubmit={(e) => void handleSave(e)}
        className="w-full max-w-[560px] bg-white h-full border-l border-slate-200 flex flex-col shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 capitalize">
              {portal.name} — Voice & Keypad Triggers
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Map the default AI/TTS voice, script, and what happens when callers press 1, 2, etc.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Volume2 className="w-3.5 h-3.5 text-indigo-600" />
              Voice & Script Mapping
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Default Language
                </label>
                <select
                  value={defaultLanguage}
                  onChange={(e) => setDefaultLanguage(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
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
                  Default Voice
                </label>
                <select
                  value={defaultVoice}
                  onChange={(e) => setDefaultVoice(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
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
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Callback URL
              </label>
              <input
                type="url"
                value={defaultCallbackUrl}
                onChange={(e) => setDefaultCallbackUrl(e.target.value)}
                placeholder="https://portal.example.com/api/voice-callback"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Spoken Script Template
              </label>
              <textarea
                rows={3}
                value={defaultScript}
                onChange={(e) => setDefaultScript(e.target.value)}
                placeholder="Used if the portal omits `message` or as starter text in Test Caller."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Hash className="w-3.5 h-3.5 text-indigo-600" />
                Keypad Action Triggers (DTMF)
              </div>
              <button
                type="button"
                onClick={addRule}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Key Rule
              </button>
            </div>

            {dtmfActions.length === 0 ? (
              <div className="p-4 rounded-lg border border-dashed border-slate-300 text-xs text-slate-500 text-center">
                No keypad rules mapped yet. Click <strong>Add Key Rule</strong> to define what
                happens when the caller presses 1, 2, etc.
              </div>
            ) : (
              <div className="space-y-3">
                {dtmfActions.map((rule, idx) => (
                  <div
                    key={`${rule.digit}-${idx}`}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-700">If caller presses</span>
                        <select
                          value={rule.digit}
                          onChange={(e) => updateRule(idx, { digit: e.target.value })}
                          className="px-2.5 py-1 text-xs font-mono font-semibold rounded-md border border-indigo-200 bg-white text-indigo-700"
                        >
                          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '*', '#'].map(
                            (k) => (
                              <option key={k} value={k}>
                                Key {k}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeRule(idx)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                        title="Remove rule"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Action Type (Sent to Portal)
                        </label>
                        <select
                          value={rule.actionType}
                          onChange={(e) =>
                            updateRule(idx, {
                              actionType: e.target.value as DtmfActionRule['actionType'],
                            })
                          }
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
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
                          value={rule.label}
                          onChange={(e) => updateRule(idx, { label: e.target.value })}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Voice Confirmation Spoken Back to Caller
                      </label>
                      <input
                        type="text"
                        required
                        value={rule.spokenReply}
                        onChange={(e) => updateRule(idx, { spokenReply: e.target.value })}
                        placeholder="Thank you. Details have been sent to your WhatsApp."
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Override Webhook URL for Key {rule.digit} (optional)
                      </label>
                      <input
                        type="url"
                        value={rule.targetUrl || ''}
                        onChange={(e) => updateRule(idx, { targetUrl: e.target.value })}
                        placeholder="Leave blank to use portal/call callback URL"
                        className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 bg-white"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Voice & Triggers'}
          </button>
        </div>
      </form>
    </div>
  );
}
