import * as plivo from 'plivo';
import { getPlivoClient } from '../config/plivo';
import { getRuntimeSettings } from './settings.service';

interface PlivoSpeakParent {
  addSpeak: (
    body: string,
    attributes?: { voice?: string; language?: string; loop?: number }
  ) => unknown;
}

interface PlivoResponseBuilder extends PlivoSpeakParent {
  addGetInput: (attributes: {
    action: string;
    digitEndTimeout: number;
    executionTimeout: number;
    inputType: string;
    method: string;
    numDigits: number;
    redirect: boolean;
  }) => PlivoSpeakParent;
  toXML: () => string;
}

export interface InitiateCallInput {
  callId: string;
  toPhone: string;
  voice?: string;
}

export interface InitiateCallResult {
  requestUuid: string;
}

export function sanitizeSpeakText(text: string): string {
  return text
    .replace(/[<>&]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function renderScriptTemplate(
  template: string,
  variables?: Record<string, unknown> | null
): string {
  if (!template) {
    return '';
  }
  const safeVars = variables && typeof variables === 'object' ? variables : {};
  const interpolated = template.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_match, key: string) => {
    const val = safeVars[key];
    if (val === undefined || val === null) {
      return '';
    }
    return String(val).trim();
  });
  return sanitizeSpeakText(interpolated);
}

export function resolveTtsVoice(voice: string | undefined, defaultVoice: string): string | undefined {
  if (voice === 'DEFAULT') {
    return undefined;
  }
  const candidate = voice?.trim();
  if (candidate) {
    return candidate;
  }
  const fallback = defaultVoice.trim();
  return fallback && fallback !== 'DEFAULT' ? fallback : undefined;
}

const US_POLLY_VOICES = new Set(['Polly.Matthew', 'Polly.Joanna', 'Polly.Joey']);
const GB_POLLY_VOICES = new Set(['Polly.Brian', 'Polly.Amy']);
const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

/**
 * Ensures the Plivo <Speak> language attribute is compatible with the selected voice.
 * Notably, Plivo's legacy `MAN` voice does not support `en-IN` and falls back to female/default,
 * and US/UK Polly voices require `en-US` / `en-GB` respectively.
 */
export function resolveTtsVoiceAndLanguage(params: {
  voice: string | undefined;
  language?: string;
  defaultVoice: string;
  text?: string;
}): { voice: string | undefined; language: string } {
  const voice = resolveTtsVoice(params.voice, params.defaultVoice);
  const rawLang = params.language?.trim() || 'en-IN';
  const hasDevanagari = Boolean(params.text && DEVANAGARI_REGEX.test(params.text));

  if (!voice) {
    return { voice: undefined, language: rawLang };
  }

  if (US_POLLY_VOICES.has(voice)) {
    return { voice, language: 'en-US' };
  }

  if (GB_POLLY_VOICES.has(voice)) {
    return { voice, language: 'en-GB' };
  }

  if (voice === 'Polly.Raveena') {
    return { voice, language: rawLang === 'en-US' || rawLang === 'en-GB' ? 'en-IN' : rawLang };
  }

  if (voice === 'Polly.Aditi') {
    return { voice, language: rawLang === 'hi-IN' || hasDevanagari ? 'hi-IN' : 'en-IN' };
  }

  if (voice === 'MAN') {
    if (hasDevanagari) {
      return { voice: 'Polly.Aditi', language: 'hi-IN' };
    }
    if (rawLang === 'en-IN' || rawLang === 'hi-IN') {
      return { voice: 'MAN', language: 'en-US' };
    }
    return { voice: 'MAN', language: rawLang };
  }

  return { voice, language: rawLang };
}

export function resolveEffectiveBaseUrl(configuredBaseUrl: string): string {
  const trimmed = configuredBaseUrl.trim().replace(/\/+$/, '');
  const isVercel = process.env.VERCEL === '1';
  const isLocalOrNgrok = /^https?:\/\/(localhost|127\.0\.0\.1|.*\.ngrok[-a-z0-9.]*)/i.test(trimmed);

  if (isVercel && (!trimmed || isLocalOrNgrok)) {
    const envBaseUrl = process.env.BASE_URL?.trim().replace(/\/+$/, '');
    if (envBaseUrl && !/^https?:\/\/(localhost|127\.0\.0\.1|.*\.ngrok[-a-z0-9.]*)/i.test(envBaseUrl)) {
      console.warn(`[Plivo] Ignoring stale baseUrl "${trimmed}" on Vercel; using BASE_URL "${envBaseUrl}"`);
      return envBaseUrl;
    }
    const vercelHost =
      process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() || process.env.VERCEL_URL?.trim();
    if (vercelHost) {
      const resolved = `https://${vercelHost.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
      console.warn(`[Plivo] Ignoring stale baseUrl "${trimmed}" on Vercel; using "${resolved}"`);
      return resolved;
    }
  }

  return trimmed;
}

export function buildAnswerXmlWithConfig(params: {
  callId: string;
  message: string;
  language?: string;
  voice?: string;
  baseUrl: string;
  defaultVoice: string;
  promptPrefix?: string;
  attempt?: number;
}): string {
  const baseUrl = resolveEffectiveBaseUrl(params.baseUrl);
  const sanitizedMessage = sanitizeSpeakText(params.message);
  const prefix = params.promptPrefix ? sanitizeSpeakText(params.promptPrefix) : '';
  const fullPrompt = prefix ? `${prefix} ${sanitizedMessage}`.trim() : sanitizedMessage;
  const { voice, language } = resolveTtsVoiceAndLanguage({
    voice: params.voice,
    language: params.language,
    defaultVoice: params.defaultVoice,
    text: fullPrompt,
  });
  const attempt = params.attempt ?? 1;

  const dtmfAction = `${baseUrl}/webhooks/plivo/dtmf?callId=${encodeURIComponent(params.callId)}${voice ? `&voice=${encodeURIComponent(voice)}` : ''}${attempt > 1 ? `&attempt=${attempt}` : ''}`;

  const response = plivo.Response() as unknown as PlivoResponseBuilder;
  const getInput = response.addGetInput({
    action: dtmfAction,
    digitEndTimeout: 6,
    executionTimeout: 15,
    inputType: 'dtmf',
    method: 'POST',
    numDigits: 1,
    redirect: true,
  });

  const speakAttrs = voice ? { language, voice } : { language };
  getInput.addSpeak(fullPrompt, speakAttrs);
  response.addSpeak('No input received. Goodbye.', speakAttrs);

  return response.toXML();
}

export async function buildAnswerXml(params: {
  callId: string;
  message: string;
  language?: string;
  voice?: string;
  promptPrefix?: string;
  attempt?: number;
}): Promise<string> {
  const settings = await getRuntimeSettings();
  return buildAnswerXmlWithConfig({
    ...params,
    baseUrl: settings.baseUrl,
    defaultVoice: settings.plivoTtsVoice,
  });
}

export function buildDtmfXmlWithConfig(
  language = 'en-IN',
  voice?: string,
  defaultVoice = 'Polly.Aditi',
  spokenReply?: string
): string {
  const text = sanitizeSpeakText(spokenReply || '') || 'Thank you. Your response has been recorded.';
  const resolved = resolveTtsVoiceAndLanguage({
    voice,
    language,
    defaultVoice,
    text,
  });
  const response = plivo.Response() as unknown as PlivoResponseBuilder;
  response.addSpeak(
    text,
    resolved.voice ? { language: resolved.language, voice: resolved.voice } : { language: resolved.language }
  );
  return response.toXML();
}

export async function buildDtmfXml(
  language = 'en-IN',
  voice?: string,
  spokenReply?: string
): Promise<string> {
  const settings = await getRuntimeSettings();
  return buildDtmfXmlWithConfig(language, voice, settings.plivoTtsVoice, spokenReply);
}

export function calculateEstimatedCostInr(durationSec: number): number {
  const safeDuration = Math.max(0, Math.floor(durationSec));
  if (safeDuration === 0) {
    return 0;
  }
  const billedMinutes = Math.ceil(safeDuration / 60);
  return Number((billedMinutes * 0.38).toFixed(2));
}

export async function createOutboundCall(
  input: InitiateCallInput
): Promise<InitiateCallResult> {
  const settings = await getRuntimeSettings();
  if (!settings.plivoAuthId || !settings.plivoAuthToken || !settings.plivoFromNumber) {
    throw new Error(
      'Plivo credentials (PLIVO_AUTH_ID, PLIVO_AUTH_TOKEN, PLIVO_FROM_NUMBER) must be configured in Settings'
    );
  }

  const baseUrl = resolveEffectiveBaseUrl(settings.baseUrl);
  const encodedCallId = encodeURIComponent(input.callId);
  const voice = resolveTtsVoice(input.voice, settings.plivoTtsVoice);

  const answerUrl = `${baseUrl}/webhooks/plivo/answer?callId=${encodedCallId}${voice ? `&voice=${encodeURIComponent(voice)}` : ''}`;
  const hangupUrl = `${baseUrl}/webhooks/plivo/hangup?callId=${encodedCallId}`;

  console.log(
    `[Plivo] Creating call callId=${input.callId} from=${settings.plivoFromNumber} to=${input.toPhone} voice=${voice ?? 'DEFAULT'} answerUrl=${answerUrl}`
  );

  const client = getPlivoClient(settings.plivoAuthId, settings.plivoAuthToken);
  const response = await client.calls.create(settings.plivoFromNumber, input.toPhone, answerUrl, {
    answerMethod: 'POST',
    hangupUrl,
    hangupMethod: 'POST',
    ringTimeout: 30,
    timeLimit: 120,
  });

  const requestUuid = Array.isArray(response.requestUuid)
    ? response.requestUuid[0] ?? ''
    : String(response.requestUuid ?? '');

  console.log(`[Plivo] Call queued callId=${input.callId} requestUuid=${requestUuid}`);

  return { requestUuid };
}
