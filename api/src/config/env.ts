import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// the .env file lives at the repo root, shared by docker compose and the api
const rootEnvFile = fileURLToPath(new URL('../../../.env', import.meta.url));

if (existsSync(rootEnvFile)) {
  process.loadEnvFile(rootEnvFile);
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().default(4000),
  CLIENT_URL: z.url().default('http://localhost:5173'),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  JWT_ACCESS_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().positive().default(30),
  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
  ML_SERVICE_URL: z.url().default('http://localhost:8000'),
  // shared secret for the ml service, since a hugging face space is reachable by anyone
  ML_API_KEY: z.string().optional(),
  // how many proxies sit in front of the api (vercel + render in production), so rate limits see the real ip
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

const PLACEHOLDERS = ['your-cloud-name', 'your-api-key', 'your-api-secret'];

// extra checks so a half configured production deploy refuses to start
const productionSchema = envSchema.superRefine((value, ctx) => {
  if (value.NODE_ENV !== 'production') return;

  const cloudinary = [
    value.CLOUDINARY_CLOUD_NAME,
    value.CLOUDINARY_API_KEY,
    value.CLOUDINARY_API_SECRET,
  ];
  if (cloudinary.some((v) => PLACEHOLDERS.includes(v))) {
    ctx.addIssue({
      code: 'custom',
      path: ['CLOUDINARY_API_KEY'],
      message: 'Set real Cloudinary keys',
    });
  }

  if (!value.CLIENT_URL.startsWith('https://')) {
    ctx.addIssue({ code: 'custom', path: ['CLIENT_URL'], message: 'Must be an https url' });
  }
});

// fail fast on startup if something is missing instead of crashing later
const parsed = productionSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', z.flattenError(parsed.error).fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
