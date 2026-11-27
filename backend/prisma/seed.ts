import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import crypto from 'node:crypto';

const prisma = new PrismaClient();

function generateApiKey(prefix: string): string {
  return `vh_live_${prefix}_${crypto.randomBytes(16).toString('hex')}`;
}

async function main(): Promise<void> {
  const portals = [
    {
      name: 'grievance',
      apiKey: process.env.SEED_GRIEVANCE_API_KEY || generateApiKey('grievance'),
      defaultCallbackUrl:
        process.env.SEED_GRIEVANCE_CALLBACK_URL || 'https://grievance.example.com/api/voice-callback',
      defaultLanguage: 'en-IN',
      defaultVoice: 'Polly.Aditi',
      defaultScript:
        'New grievance received from Prabhu Das regarding Water Supply. Press 1 to acknowledge and receive details on WhatsApp, or press 2 to escalate.',
      dtmfActions: [
        {
          digit: '1',
          label: 'Send Grievance Details on WhatsApp',
          actionType: 'WHATSAPP_DISPATCH',
          spokenReply: 'Thank you. Grievance details have been sent to your WhatsApp.',
          targetUrl: '',
        },
        {
          digit: '2',
          label: 'Escalate to Senior Officer',
          actionType: 'ESCALATE',
          spokenReply: 'Thank you. This grievance has been marked for supervisor escalation.',
          targetUrl: '',
        },
      ],
      isActive: true,
    },
    {
      name: 'jsgsmile',
      apiKey: process.env.SEED_JSGSMILE_API_KEY || generateApiKey('jsgsmile'),
      defaultCallbackUrl:
        process.env.SEED_JSGSMILE_CALLBACK_URL || 'https://jsgsmile.example.com/api/voice-callback',
      defaultLanguage: 'en-IN',
      defaultVoice: 'Polly.Raveena',
      defaultScript:
        'New procurement is published by Vedanta company for 100 light bulbs. To get more details and the link via email, press 1.',
      dtmfActions: [
        {
          digit: '1',
          label: 'Send Procurement Link via Email',
          actionType: 'EMAIL_DISPATCH',
          spokenReply:
            'Thank you. The procurement link and tender details have been sent to your email.',
          targetUrl: '',
        },
        {
          digit: '2',
          label: 'Skip This Tender',
          actionType: 'OPT_OUT',
          spokenReply: 'Thank you. Your preference has been recorded.',
          targetUrl: '',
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
    baseUrl: process.env.BASE_URL || 'https://occupancy-rambling-chivalry.ngrok-free.dev',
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
