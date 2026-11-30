import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetEnvCache } from '../../config/env';

vi.mock('../../config/prisma', () => ({
  prisma: {
    systemConfig: {
      findUnique: vi.fn().mockResolvedValue(null),
    },
  },
}));
import {
  buildAnswerXml,
  buildDtmfXml,
  calculateEstimatedCostInr,
  renderScriptTemplate,
  resolveEffectiveBaseUrl,
  sanitizeSpeakText,
} from '../plivo.service';

describe('plivo.service', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/voicehub';
    process.env.PLIVO_AUTH_ID = 'MA1234567890';
    process.env.PLIVO_AUTH_TOKEN = 'test-auth-token';
    process.env.PLIVO_FROM_NUMBER = '+918012345678';
    process.env.PLIVO_TTS_VOICE = 'Polly.Aditi';
    process.env.ADMIN_API_KEY = 'vh_admin_test_key_1234';
    process.env.BASE_URL = 'https://voice.example.com';
    resetEnvCache();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetEnvCache();
  });

  it('sanitizes unsafe XML characters from dynamic speak text', () => {
    const cleaned = sanitizeSpeakText('Hello <script>alert(1)</script> & goodbye > now');
    expect(cleaned).not.toContain('<');
    expect(cleaned).not.toContain('>');
    expect(cleaned).not.toContain('&');
    expect(cleaned).toBe('Hello script alert(1) /script goodbye now');
  });

  it('builds valid Answer XML matching the Plivo GetInput contract', async () => {
    const xml = await buildAnswerXml({
      callId: '11111111-1111-4111-8111-111111111111',
      message: 'New grievance from Prabhu Das & team <urgent>',
      language: 'en-IN',
    });

    expect(xml).toContain('<Response>');
    expect(xml).toContain(
      'action="https://voice.example.com/webhooks/plivo/dtmf?callId=11111111-1111-4111-8111-111111111111&amp;voice=Polly.Aditi"'
    );
    expect(xml).toContain('digitEndTimeout="6"');
    expect(xml).toContain('executionTimeout="15"');
    expect(xml).toContain('inputType="dtmf"');
    expect(xml).toContain('method="POST"');
    expect(xml).toContain('numDigits="1"');
    expect(xml).toContain('redirect="true"');
    expect(xml).toContain(
      '<Speak language="en-IN" voice="Polly.Aditi">New grievance from Prabhu Das team urgent</Speak>'
    );
    expect(xml).toContain(
      '<Speak language="en-IN" voice="Polly.Aditi">No input received. Goodbye.</Speak>'
    );
  });

  it('builds valid DTMF confirmation XML with custom voice', async () => {
    const xml = await buildDtmfXml('hi-IN', 'Polly.Raveena');
    expect(xml).toBe(
      '<Response><Speak language="hi-IN" voice="Polly.Raveena">Thank you. Your response has been recorded.</Speak></Response>'
    );
  });

  it('calculates INR cost per started minute at ₹0.38/min', () => {
    expect(calculateEstimatedCostInr(0)).toBe(0);
    expect(calculateEstimatedCostInr(1)).toBe(0.38);
    expect(calculateEstimatedCostInr(60)).toBe(0.38);
    expect(calculateEstimatedCostInr(61)).toBe(0.76);
    expect(calculateEstimatedCostInr(120)).toBe(0.76);
  });

  it('overrides stale localhost/ngrok baseUrl when running on Vercel', () => {
    process.env.VERCEL = '1';
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'voice-backend-pugarch.vercel.app';
    delete process.env.BASE_URL;

    expect(resolveEffectiveBaseUrl('https://occupancy-rambling-chivalry.ngrok-free.dev')).toBe(
      'https://voice-backend-pugarch.vercel.app'
    );
    expect(resolveEffectiveBaseUrl('http://localhost:8080')).toBe(
      'https://voice-backend-pugarch.vercel.app'
    );
    expect(resolveEffectiveBaseUrl('https://custom.example.com/')).toBe(
      'https://custom.example.com'
    );
  });

  it('interpolates {{variable}} placeholders and sanitizes unsafe XML characters', () => {
    const rendered = renderScriptTemplate(
      'Hello {{adminName}}, new {{departmentName}} grievance from {{citizenName}} & <team>.',
      {
        adminName: 'Ramesh',
        departmentName: 'Water Supply',
        citizenName: 'Prabhu Das',
      }
    );
    expect(rendered).toBe(
      'Hello Ramesh, new Water Supply grievance from Prabhu Das team .'
    );
  });

  it('aligns Plivo <Speak> language with voice capabilities for MAN and Polly voices', async () => {
    const manXml = await buildAnswerXml({
      callId: '11111111-1111-4111-8111-111111111111',
      message: 'New grievance received.',
      language: 'en-IN',
      voice: 'MAN',
    });
    expect(manXml).toContain('<Speak language="en-US" voice="MAN">');

    const matthewXml = await buildAnswerXml({
      callId: '11111111-1111-4111-8111-111111111111',
      message: 'New grievance received.',
      language: 'en-IN',
      voice: 'Polly.Matthew',
    });
    expect(matthewXml).toContain('<Speak language="en-US" voice="Polly.Matthew">');

    const brianXml = await buildDtmfXml('en-IN', 'Polly.Brian');
    expect(brianXml).toContain('<Speak language="en-GB" voice="Polly.Brian">');

    const hindiManXml = await buildAnswerXml({
      callId: '11111111-1111-4111-8111-111111111111',
      message: 'नमस्ते रमेश जी',
      language: 'hi-IN',
      voice: 'MAN',
    });
    expect(hindiManXml).toContain('<Speak language="hi-IN" voice="Polly.Aditi">');
  });
});
