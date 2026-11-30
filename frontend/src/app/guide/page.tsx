'use client';

import { ArrowRight, Check, Copy, Database, Layers, PhoneCall, Webhook } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fetchPortals, fetchSettings, type PortalItem } from '@/lib/api';

export default function IntegrationGuidePage() {
  const [portals, setPortals] = useState<PortalItem[]>([]);
  const [baseUrl, setBaseUrl] = useState('http://localhost:8080');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    void fetchPortals()
      .then((res) => setPortals(res.items))
      .catch(() => {});
    void fetchSettings()
      .then((s) => {
        if (s.baseUrl) setBaseUrl(s.baseUrl);
      })
      .catch(() => {});
  }, []);

  const copyText = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const grievancePortal = portals.find((p) => p.name.includes('grievance'));
  const jsgPortal = portals.find((p) => p.name.includes('jsg'));

  const triggerSnippet = `import axios from 'axios';

// Call this whenever a new Grievance or Procurement is created
export async function triggerVoiceCall({
  phone,
  referenceId,
  variables,
  message,
  callbackUrl,
  voice,
}) {
  const { data } = await axios.post(
    '${baseUrl}/api/v1/calls',
    {
      phone,
      reference_id: String(referenceId), // MongoDB ObjectId or Postgres ID
      ...(variables ? { variables } : {}),
      ...(message ? { message } : {}),     // Optional: defaults to Portal's configured script
      ...(voice ? { voice } : {}),         // Optional: defaults to Portal's configured voice
      ...(callbackUrl ? { callback_url: callbackUrl } : {}),
      idempotency_key: \`\${referenceId}-\${phone}\`,
    },
    {
      timeout: 5000,
      headers: {
        'x-api-key': process.env.VOICE_HUB_API_KEY, // Unique per portal
      },
    }
  );
  return data;
}`;

  const callbackSnippet = `// POST /api/voice-callback inside Grievance or JSG SMILE portal
export async function handleVoiceCallback(req, res) {
  const { referenceId, digitPressed, phone, callId } = req.body;

  if (digitPressed === '1') {
    // 1. Look up the Grievance (MongoDB) or Procurement (Postgres) by referenceId
    // 2. Trigger WhatsApp Cloud API or Email with the link/details
  }

  return res.status(200).json({ ok: true, callId });
}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
          Multi-Portal Integration Guide
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          How WhatsApp Grievance, JSG SMILE, and future apps share one Voice Hub with isolated
          scripts, voices, logs, and callbacks
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          End-to-End Call & Callback Flow
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-stretch">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700">
              <Layers className="w-4 h-4" />
              1. Portal Triggers Call
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Portal sends <code className="font-mono">x-api-key</code>, dynamic{' '}
              <code className="font-mono">message</code> script, <code className="font-mono">voice</code>,{' '}
              <code className="font-mono">reference_id</code>, and{' '}
              <code className="font-mono">callback_url</code>.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700">
              <Database className="w-4 h-4" />
              2. Voice Hub Tags & Dials
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Identifies portal from <code className="font-mono">x-api-key</code>, saves{' '}
              <code className="font-mono">CallLog</code> in NeonDB, and dials via Plivo.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700">
              <PhoneCall className="w-4 h-4" />
              3. User Listens & Presses 1
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Plivo speaks the portal&apos;s script in the chosen voice and captures keypad{' '}
              <code className="font-mono">Digits</code> via <code className="font-mono">/dtmf</code>.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700">
              <Webhook className="w-4 h-4" />
              4. Portal Executes Action
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Voice Hub POSTs <code className="font-mono">referenceId</code> +{' '}
              <code className="font-mono">digitPressed</code> back to that portal to send WhatsApp
              or Email.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="min-w-0 bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900">
              WhatsApp Grievance Portal
            </span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
              MongoDB ObjectId
            </span>
          </div>
          <p className="text-xs text-slate-600">
            Sends officer alert script with <code className="font-mono">reference_id</code> =
            24-char Grievance ID. When officer presses 1, Grievance Portal sends WhatsApp Cloud API
            details.
          </p>
          {grievancePortal && (
            <div className="pt-2 flex items-center gap-2 text-xs font-mono text-slate-700 min-w-0">
              <ArrowRight className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="truncate min-w-0">Key: {grievancePortal.apiKey}</span>
            </div>
          )}
        </div>

        <div className="min-w-0 bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900">
              JSG SMILE Procurement Portal
            </span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
              PostgreSQL ID
            </span>
          </div>
          <p className="text-xs text-slate-600">
            Sends seller tender script (e.g. Vedanta 100 bulbs) with{' '}
            <code className="font-mono">reference_id</code> = tender ID. When seller presses 1,
            JSG SMILE emails the procurement link.
          </p>
          {jsgPortal && (
            <div className="pt-2 flex items-center gap-2 text-xs font-mono text-slate-700 min-w-0">
              <ArrowRight className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="truncate min-w-0">Key: {jsgPortal.apiKey}</span>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="min-w-0 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              1. Trigger Snippet (Drop into Any Portal)
            </h2>
            <button
              type="button"
              onClick={() => void copyText('trigger', triggerSnippet)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0"
            >
              {copiedId === 'trigger' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedId === 'trigger' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto max-w-full leading-relaxed">
            {triggerSnippet}
          </pre>
        </div>

        <div className="min-w-0 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              2. Callback Receiver Route (In Your Portal)
            </h2>
            <button
              type="button"
              onClick={() => void copyText('callback', callbackSnippet)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0"
            >
              {copiedId === 'callback' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedId === 'callback' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto max-w-full leading-relaxed">
            {callbackSnippet}
          </pre>
        </div>
      </div>
    </div>
  );
}
