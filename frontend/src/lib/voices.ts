export type DtmfActionType =
  | 'WHATSAPP_DISPATCH'
  | 'EMAIL_DISPATCH'
  | 'SMS_DISPATCH'
  | 'CALLBACK_WEBHOOK'
  | 'ESCALATE'
  | 'OPT_OUT'
  | 'REPEAT';

export interface DtmfActionRule {
  digit: string;
  label: string;
  actionType: DtmfActionType;
  actionKey?: string;
  spokenReply: string;
  targetUrl?: string | null;
  callbackPayload?: Record<string, unknown> | null;
  fireWebhook?: boolean;
}

export interface VoiceOption {
  value: string;
  label: string;
  region: string;
  gender: 'Female' | 'Male' | 'Standard';
  languages: string[];
}

export const PLIVO_VOICE_OPTIONS: VoiceOption[] = [
  {
    value: 'Polly.Aditi',
    label: 'Polly.Aditi — Indian English & Hindi (Bilingual)',
    region: 'India (en-IN / hi-IN)',
    gender: 'Female',
    languages: ['en-IN', 'hi-IN'],
  },
  {
    value: 'Polly.Raveena',
    label: 'Polly.Raveena — Indian English',
    region: 'India (en-IN)',
    gender: 'Female',
    languages: ['en-IN'],
  },
  {
    value: 'WOMAN',
    label: 'WOMAN — Plivo Built-in Female',
    region: 'en-IN / en-US / en-GB',
    gender: 'Female',
    languages: ['en-IN', 'en-US', 'en-GB'],
  },
  {
    value: 'MAN',
    label: 'MAN — Plivo Built-in Male (uses en-US / en-GB)',
    region: 'en-US / en-GB',
    gender: 'Male',
    languages: ['en-US', 'en-GB'],
  },
  {
    value: 'DEFAULT',
    label: 'Plivo System Default',
    region: 'Auto by Language',
    gender: 'Standard',
    languages: ['en-IN', 'hi-IN', 'en-US', 'en-GB'],
  },
  {
    value: 'Polly.Matthew',
    label: 'Polly.Matthew — US English (Male)',
    region: 'US (en-US)',
    gender: 'Male',
    languages: ['en-US'],
  },
  {
    value: 'Polly.Joanna',
    label: 'Polly.Joanna — US English (Female)',
    region: 'US (en-US)',
    gender: 'Female',
    languages: ['en-US'],
  },
  {
    value: 'Polly.Joey',
    label: 'Polly.Joey — US English (Male)',
    region: 'US (en-US)',
    gender: 'Male',
    languages: ['en-US'],
  },
  {
    value: 'Polly.Brian',
    label: 'Polly.Brian — British English (Male)',
    region: 'UK (en-GB)',
    gender: 'Male',
    languages: ['en-GB'],
  },
  {
    value: 'Polly.Amy',
    label: 'Polly.Amy — British English (Female)',
    region: 'UK (en-GB)',
    gender: 'Female',
    languages: ['en-GB'],
  },
];

export const LANGUAGE_OPTIONS = [
  { value: 'en-IN', label: 'en-IN (Indian English)' },
  { value: 'hi-IN', label: 'hi-IN (Hindi)' },
  { value: 'en-US', label: 'en-US (US English)' },
  { value: 'en-GB', label: 'en-GB (British English)' },
];

export const ACTION_TYPE_OPTIONS: Array<{ value: DtmfActionType; label: string }> = [
  { value: 'WHATSAPP_DISPATCH', label: 'WhatsApp Dispatch' },
  { value: 'EMAIL_DISPATCH', label: 'Email Dispatch' },
  { value: 'SMS_DISPATCH', label: 'SMS Dispatch' },
  { value: 'CALLBACK_WEBHOOK', label: 'Custom Webhook Action' },
  { value: 'ESCALATE', label: 'Escalate to Supervisor' },
  { value: 'OPT_OUT', label: 'Opt-Out / Skip' },
  { value: 'REPEAT', label: 'Repeat Prompt (No Webhook)' },
];

export const SCRIPT_VARIABLE_CHIPS = [
  { token: '{{adminName}}', sample: 'Ramesh Sharma' },
  { token: '{{departmentName}}', sample: 'Water Supply' },
  { token: '{{citizenName}}', sample: 'Prabhu Das' },
  { token: '{{sellerName}}', sample: 'Kalinga Traders' },
  { token: '{{buyerOrg}}', sample: 'Vedanta Limited' },
  { token: '{{titleStr}}', sample: '100 Industrial LED Bulbs' },
  { token: '{{methodStr}}', sample: 'Limited Tender' },
  { token: '{{numStr}}', sample: 'LTND-2026-041' },
];

export function getVoiceOption(voiceValue: string): VoiceOption | undefined {
  return PLIVO_VOICE_OPTIONS.find((opt) => opt.value === voiceValue);
}

export function getCompatibleLanguage(voiceValue: string, currentLanguage: string): string {
  const option = getVoiceOption(voiceValue);
  if (!option || option.languages.includes(currentLanguage)) {
    return currentLanguage;
  }
  return option.languages[0] ?? currentLanguage;
}
