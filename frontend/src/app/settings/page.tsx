'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  HardDrive,
  Phone,
  Save,
  ShieldCheck,
  Wifi,
  XCircle,
} from 'lucide-react';
import {
  fetchSettings,
  getApiErrorMessage,
  getCachedSettings,
  testSettingsConnections,
  updateSettings,
  type RuntimeSettings,
  type SettingsTestResult,
} from '@/lib/api';
import { PLIVO_VOICE_OPTIONS } from '@/lib/voices';

export default function SettingsPage() {
  const initialSettings = getCachedSettings();
  const [form, setForm] = useState<RuntimeSettings | null>(initialSettings);
  const [loading, setLoading] = useState(!initialSettings);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<SettingsTestResult | null>(null);
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});

  const loadSettings = useCallback(async () => {
    if (!getCachedSettings()) {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await fetchSettings();
      setForm(data);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to load Voice Hub settings'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const toggleReveal = (key: string) => {
    setShowSecrets((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const updated = await updateSettings(form);
      setForm(updated);
      setSavedMsg('All settings saved to NeonDB (SystemConfig) and active immediately.');
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to save settings'));
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnections = async () => {
    setTesting(true);
    setError(null);
    try {
      const res = await testSettingsConnections();
      setTestResult(res);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to test connections'));
    } finally {
      setTesting(false);
    }
  };

  if (loading || !form) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold text-slate-900">Settings</h1>
        <div className="p-8 rounded-xl bg-white border border-slate-200 text-sm text-slate-500">
          {error ? error : 'Loading NeonDB SystemConfig...'}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Platform Settings
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage Plivo, Webhook Base URL, CORS, and Storage credentials directly in NeonDB
            instead of <code className="font-mono text-xs">.env</code> files
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleTestConnections()}
            disabled={testing}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Wifi className="w-4 h-4" />
            {testing ? 'Testing...' : 'Test Plivo & Storage'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save to NeonDB'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {savedMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <Database className="w-4 h-4 shrink-0" />
          {savedMsg}
        </div>
      )}

      {testResult && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center gap-2.5 ${
              testResult.plivo.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {testResult.plivo.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0" />
            )}
            <div>
              <span className="font-semibold">Plivo:</span> {testResult.plivo.detail}
            </div>
          </div>
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center gap-2.5 ${
              testResult.storage.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {testResult.storage.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0" />
            )}
            <div>
              <span className="font-semibold">Storage:</span> {testResult.storage.detail}
            </div>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Phone className="w-4 h-4 text-indigo-600" />
          Plivo Telephony & Voice
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              PLIVO_AUTH_ID
            </label>
            <input
              type="text"
              value={form.plivoAuthId}
              onChange={(e) => setForm({ ...form, plivoAuthId: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              PLIVO_AUTH_TOKEN
            </label>
            <div className="relative">
              <input
                type={showSecrets.plivoToken ? 'text' : 'password'}
                value={form.plivoAuthToken}
                onChange={(e) => setForm({ ...form, plivoAuthToken: e.target.value })}
                className="w-full pl-3 pr-9 py-2 text-sm font-mono rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={() => toggleReveal('plivoToken')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showSecrets.plivoToken ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              PLIVO_FROM_NUMBER (E.164)
            </label>
            <input
              type="text"
              value={form.plivoFromNumber}
              onChange={(e) => setForm({ ...form, plivoFromNumber: e.target.value })}
              placeholder="+912269857393"
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              PLIVO_TTS_VOICE (Default AI / TTS Voice)
            </label>
            <select
              value={form.plivoTtsVoice}
              onChange={(e) => setForm({ ...form, plivoTtsVoice: e.target.value })}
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
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <ShieldCheck className="w-4 h-4 text-indigo-600" />
          Webhook Routing & Security
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              BASE_URL (ngrok or Cloud Run HTTPS URL)
            </label>
            <input
              type="url"
              value={form.baseUrl}
              onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              CORS_ORIGINS (comma-separated)
            </label>
            <input
              type="text"
              value={form.corsOrigins}
              onChange={(e) => setForm({ ...form, corsOrigins: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ADMIN_API_KEY
            </label>
            <div className="relative">
              <input
                type={showSecrets.adminKey ? 'text' : 'password'}
                value={form.adminApiKey}
                onChange={(e) => setForm({ ...form, adminApiKey: e.target.value })}
                className="w-full pl-3 pr-9 py-2 text-sm font-mono rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={() => toggleReveal('adminKey')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showSecrets.adminKey ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Must match the server-side <code className="font-mono">ADMIN_API_KEY</code> in
              Next.js <code className="font-mono">.env.local</code>.
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200 min-w-0">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800">SKIP_PLIVO_SIGNATURE</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Bypass V3 signature checks during local ngrok dev (always enforced in production)
              </div>
            </div>
            <input
              type="checkbox"
              checked={form.skipPlivoSignature}
              onChange={(e) => setForm({ ...form, skipPlivoSignature: e.target.checked })}
              className="w-4 h-4 shrink-0 accent-indigo-600 cursor-pointer"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 min-w-0">
            <HardDrive className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>Audio Storage Provider (Future Sarvam TTS / Recordings)</span>
          </div>
          <select
            value={form.storageProvider}
            onChange={(e) =>
              setForm({
                ...form,
                storageProvider: e.target.value === 'gcp' ? 'gcp' : 'cloudinary',
              })
            }
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white self-start sm:self-auto"
          >
            <option value="cloudinary">STORAGE_PROVIDER = cloudinary</option>
            <option value="gcp">STORAGE_PROVIDER = gcp</option>
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              CLOUDINARY_CLOUD_NAME
            </label>
            <input
              type="text"
              value={form.cloudinaryCloudName}
              onChange={(e) => setForm({ ...form, cloudinaryCloudName: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              CLOUDINARY_API_KEY
            </label>
            <input
              type="text"
              value={form.cloudinaryApiKey}
              onChange={(e) => setForm({ ...form, cloudinaryApiKey: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              CLOUDINARY_API_SECRET
            </label>
            <div className="relative">
              <input
                type={showSecrets.cloudinarySecret ? 'text' : 'password'}
                value={form.cloudinaryApiSecret}
                onChange={(e) => setForm({ ...form, cloudinaryApiSecret: e.target.value })}
                className="w-full pl-3 pr-9 py-2 text-sm font-mono rounded-lg border border-slate-200"
              />
              <button
                type="button"
                onClick={() => toggleReveal('cloudinarySecret')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showSecrets.cloudinarySecret ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              GCP_PROJECT_ID (Production)
            </label>
            <input
              type="text"
              value={form.gcpProjectId}
              onChange={(e) => setForm({ ...form, gcpProjectId: e.target.value })}
              placeholder="Optional in dev"
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              GCP_STORAGE_BUCKET (Production)
            </label>
            <input
              type="text"
              value={form.gcpStorageBucket}
              onChange={(e) => setForm({ ...form, gcpStorageBucket: e.target.value })}
              placeholder="Optional in dev"
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200"
            />
          </div>
        </div>
      </div>
    </form>
  );
}
