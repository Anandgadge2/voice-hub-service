import { z } from 'zod';

export const voiceSchema = z
  .string()
  .trim()
  .regex(
    /^(DEFAULT|MAN|WOMAN|Polly\.[A-Za-z0-9-]+)$/,
    'Voice must be DEFAULT, MAN, WOMAN, or Polly.<Name>'
  );

export const dtmfActionRuleSchema = z.object({
  digit: z
    .string()
    .trim()
    .regex(/^[0-9*#]$/, 'Digit must be a single keypad key (0-9, *, #)'),
  label: z.string().trim().min(1, 'Label is required').max(120),
  actionType: z
    .enum([
      'WHATSAPP_DISPATCH',
      'EMAIL_DISPATCH',
      'SMS_DISPATCH',
      'CALLBACK_WEBHOOK',
      'ESCALATE',
      'OPT_OUT',
      'REPEAT',
    ])
    .default('CALLBACK_WEBHOOK'),
  actionKey: z.string().trim().max(64).optional().default(''),
  spokenReply: z
    .string()
    .trim()
    .min(2, 'Spoken reply is required')
    .max(500),
  targetUrl: z.string().trim().url().optional().or(z.literal('')).nullable(),
  callbackPayload: z.record(z.unknown()).optional().nullable(),
  fireWebhook: z.boolean().optional().default(true),
});

export type DtmfActionRule = z.infer<typeof dtmfActionRuleSchema>;

export const dtmfActionsArraySchema = z.array(dtmfActionRuleSchema).max(12);

export function parseDtmfActions(raw: unknown): DtmfActionRule[] {
  const parsed = dtmfActionsArraySchema.safeParse(raw);
  return parsed.success ? parsed.data : [];
}

export function findDtmfRule(
  rawActions: unknown,
  digit: string | null | undefined
): DtmfActionRule | undefined {
  if (!digit) {
    return undefined;
  }
  return parseDtmfActions(rawActions).find((rule) => rule.digit === digit);
}
