import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8080),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  BASE_URL: z.string().url().default('http://localhost:8080'),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DIRECT_URL: z.string().optional(),

  PLIVO_AUTH_ID: z.string().optional().default(''),
  PLIVO_AUTH_TOKEN: z.string().optional().default(''),
  PLIVO_FROM_NUMBER: z.string().optional().default(''),
  PLIVO_TTS_VOICE: z.string().trim().default('Polly.Aditi'),
  SKIP_PLIVO_SIGNATURE: z
    .string()
    .optional()
    .transform((val) => val === 'true'),

  ADMIN_API_KEY: z.string().optional().default(''),

  STORAGE_PROVIDER: z.enum(['cloudinary', 'gcp']).default('cloudinary'),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  GCP_PROJECT_ID: z.string().optional().default(''),
  GCP_STORAGE_BUCKET: z.string().optional().default(''),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}
