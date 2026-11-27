export type DtmfActionType =
  | 'WHATSAPP_DISPATCH'
  | 'EMAIL_DISPATCH'
  | 'CALLBACK_WEBHOOK'
  | 'ESCALATE'
  | 'OPT_OUT';

export interface DtmfActionRule {
  digit: string;
  label: string;
  actionType: DtmfActionType;
  spokenReply: string;
  targetUrl?: string | null;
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
    region: 'All Supported Languages',
    gender: 'Female',
    languages: ['en-IN', 'hi-IN', 'en-US', 'en-GB'],
  },
  {
    value: 'MAN',
    label: 'MAN — Plivo Built-in Male',
    region: 'All Supported Languages',
    gender: 'Male',
    languages: ['en-IN', 'hi-IN', 'en-US', 'en-GB'],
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

export const ACTION_TYPE_OPTIONS: { value: DtmfActionType; label: string }[] = [
  { value: 'WHATSAPP_DISPATCH', label: 'Send WhatsApp Message' },
  { value: 'EMAIL_DISPATCH', label: 'Send Email / Link' },
  { value: 'ESCALATE', label: 'Escalate to Supervisor' },
  { value: 'CALLBACK_WEBHOOK', label: 'Custom Webhook Action' },
  { value: 'OPT_OUT', label: 'Mark Declined / Opt Out' },
];
