import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import crypto from 'node:crypto';

const prisma = new PrismaClient();

function generateApiKey(prefix: string): string {
  return `vh_live_${prefix}_${crypto.randomBytes(16).toString('hex')}`;
}

function generateCallbackSecret(): string {
  return `vh_whsec_${crypto.randomBytes(24).toString('hex')}`;
}

async function main(): Promise<void> {
  const portals = [
    {
      name: 'grievance',
      apiKey: process.env.SEED_GRIEVANCE_API_KEY || generateApiKey('grievance'),
      callbackSecret: process.env.SEED_GRIEVANCE_CALLBACK_SECRET || generateCallbackSecret(),
      defaultCallbackUrl:
        process.env.SEED_GRIEVANCE_CALLBACK_URL || 'https://connect.pugarch.in/webhook/voice-hub',
      defaultLanguage: 'en-IN',
      defaultVoice: 'Polly.Aditi',
      defaultScript:
        'Hello {{adminName}}. New {{departmentName}} grievance received from {{citizenName}}. Press 1 to acknowledge and receive details on WhatsApp. Press 2 to escalate to supervisor. Press 9 to repeat.',
      fallbackOnMissed: true,
      dtmfActions: [
        {
          digit: '1',
          label: 'Acknowledge & Resend WhatsApp Details',
          actionType: 'WHATSAPP_DISPATCH',
          actionKey: 'acknowledge_and_resend_whatsapp',
          spokenReply: 'Thank you. Grievance details have been sent to your WhatsApp.',
          targetUrl: '',
          callbackPayload: { acknowledge: true, resendMedia: true },
          fireWebhook: true,
        },
        {
          digit: '2',
          label: 'Escalate to Senior Officer',
          actionType: 'ESCALATE',
          actionKey: 'escalate_supervisor',
          spokenReply: 'Thank you. This grievance has been escalated to your supervisor.',
          targetUrl: '',
          callbackPayload: { flagGrievance: true, notifySupervisors: true },
          fireWebhook: true,
        },
        {
          digit: '9',
          label: 'Repeat Message',
          actionType: 'REPEAT',
          actionKey: 'repeat_prompt',
          spokenReply: 'Repeating the message.',
          targetUrl: '',
          fireWebhook: false,
        },
      ],
      isActive: true,
    },
    {
      name: 'jsgsmile',
      apiKey: process.env.SEED_JSGSMILE_API_KEY || generateApiKey('jsgsmile'),
      callbackSecret: process.env.SEED_JSGSMILE_CALLBACK_SECRET || generateCallbackSecret(),
      defaultCallbackUrl:
        process.env.SEED_JSGSMILE_CALLBACK_URL || 'https://jsgsmile.in/api/v1/webhooks/voice-hub',
      defaultLanguage: 'en-IN',
      defaultVoice: 'Polly.Raveena',
      defaultScript:
        'Hello {{sellerName}}. New {{methodStr}} opportunity published by {{buyerOrg}} for {{titleStr}}. Press 1 to receive the direct procurement link via email and portal alert. Press 2 to skip this tender. Press 3 for SMS link. Press 9 to repeat.',
      fallbackOnMissed: true,
      dtmfActions: [
        {
          digit: '1',
          label: 'Send Direct Link via Email & In-App',
          actionType: 'EMAIL_DISPATCH',
          actionKey: 'send_direct_link_email_inapp',
          spokenReply:
            'Thank you. The direct procurement link has been sent to your email and portal inbox.',
          targetUrl: '',
          callbackPayload: { channels: ['email', 'in_app'] },
          fireWebhook: true,
        },
        {
          digit: '2',
          label: 'Skip This Tender',
          actionType: 'OPT_OUT',
          actionKey: 'skip_tender',
          spokenReply: 'Thank you. Your preference has been recorded.',
          targetUrl: '',
          callbackPayload: { scope: 'tender' },
          fireWebhook: true,
        },
        {
          digit: '3',
          label: 'Send Tender Link via SMS',
          actionType: 'SMS_DISPATCH',
          actionKey: 'send_tender_sms_link',
          spokenReply: 'Thank you. An SMS with the procurement link is on the way.',
          targetUrl: '',
          callbackPayload: { channels: ['sms'] },
          fireWebhook: true,
        },
        {
          digit: '9',
          label: 'Repeat Message',
          actionType: 'REPEAT',
          actionKey: 'repeat_prompt',
          spokenReply: 'Repeating the message.',
          targetUrl: '',
          fireWebhook: false,
        },
      ],
      isActive: true,
    },
  ];

  for (const portal of portals) {
    const result = await prisma.portal.upsert({
      where: { name: portal.name },
      update: {
        defaultCallbackUrl: portal.defaultCallbackUrl,
        defaultLanguage: portal.defaultLanguage,
        defaultVoice: portal.defaultVoice,
        defaultScript: portal.defaultScript,
        dtmfActions: portal.dtmfActions,
        fallbackOnMissed: portal.fallbackOnMissed,
        isActive: portal.isActive,
      },
      create: portal,
    });
    console.log(`Seeded portal "${result.name}" (id: ${result.id})`);
  }

  const configDefaults = {
    plivoAuthId: process.env.PLIVO_AUTH_ID || 'MAOGI1MMMWNGMTOTY0NC',
    plivoAuthToken: process.env.PLIVO_AUTH_TOKEN || 'NWVmNjY1ZTctNDM3Ny00NzA1LTYxMDMtYWNjZGVh',
    plivoFromNumber: process.env.PLIVO_FROM_NUMBER || '+912269857393',
    plivoTtsVoice: process.env.PLIVO_TTS_VOICE || 'Polly.Aditi',
    skipPlivoSignature: process.env.SKIP_PLIVO_SIGNATURE !== 'false',
    adminApiKey:
      process.env.ADMIN_API_KEY || 'vh_admin_dbaafadc83569337a3aaeb987aea5551a7d6b3d76a575f6e',
    baseUrl: process.env.BASE_URL || 'http://localhost:8080',
    corsOrigins:
      process.env.CORS_ORIGINS || 'http://localhost:3000,https://voice-frontend-pugarch.vercel.app',
    storageProvider: process.env.STORAGE_PROVIDER || 'cloudinary',
    cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || 'angjrtu9',
    cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '213265731754676',
    cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || 'ibfaf4xF3lzl0YHWJgSdpkwSwtQ',
    gcpProjectId: process.env.GCP_PROJECT_ID || '',
    gcpStorageBucket: process.env.GCP_STORAGE_BUCKET || '',
  };

  await prisma.systemConfig.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      ...configDefaults,
    },
  });
  console.log('Seeded SystemConfig ("default") in NeonDB');
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
