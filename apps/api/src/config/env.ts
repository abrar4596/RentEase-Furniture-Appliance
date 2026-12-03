import { z } from 'zod';
import { resolve } from 'node:path';
import dotenv from 'dotenv';

const apiDirectory = resolve(__dirname, '../..');

// Keep explicit process environment values authoritative; the monorepo root file
// is loaded first, with apps/api/.env filling in any missing API-specific values.
dotenv.config({ path: resolve(apiDirectory, '../../.env') });
dotenv.config({ path: resolve(apiDirectory, '.env') });

const mongoUriSchema = z
  .string()
  .trim()
  .min(1)
  .refine((value) => {
    const scheme = value.startsWith('mongodb+srv://')
      ? 'mongodb+srv://'
      : value.startsWith('mongodb://')
        ? 'mongodb://'
        : null;
    if (!scheme) return false;

    const authority = value.slice(scheme.length).split(/[/?#]/, 1)[0] ?? '';
    return Boolean(authority) && !/\s/.test(authority);
  }, 'Must be a valid mongodb:// or mongodb+srv:// connection string');

const nonPlaceholder = z
  .string()
  .trim()
  .min(1)
  .refine(
    (value) => !value.toLowerCase().includes('placeholder'),
    'Must not be a placeholder value'
  );

const optionalNonPlaceholder = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  nonPlaceholder.optional()
);

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(5000),
  MONGODB_URI: mongoUriSchema.default('mongodb://127.0.0.1:27017/rentease_dev'),
  CORS_ORIGIN: z.string().trim().default('http://localhost:3000'),
  JWT_ACCESS_SECRET: z.string().trim().min(16).default('dev_jwt_access_secret_min_16_chars!'),
  JWT_REFRESH_SECRET: z.string().trim().min(16).default('dev_jwt_refresh_secret_min_16_chars!'),
  JWT_ACCESS_EXPIRY: z.string().default('15m'),
  JWT_REFRESH_EXPIRY: z.string().default('7d'),
  COOKIE_SECRET: z.string().trim().min(16).default('dev_cookie_secret_at_least_16_chars!'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(15 * 60 * 1000), // 15 mins
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(100),
  CLOUDINARY_CLOUD_NAME: z.string().trim().default('rentease_test_cloud'),
  CLOUDINARY_API_KEY: z.string().trim().default('test_api_key_123456789'),
  CLOUDINARY_API_SECRET: z.string().trim().default('test_api_secret_abcdefghijk'),
  RAZORPAY_KEY_ID: z.string().trim().default('rzp_test_placeholder_key_id'),
  RAZORPAY_KEY_SECRET: z.string().trim().default('rzp_test_placeholder_key_secret'),
  RAZORPAY_WEBHOOK_SECRET: optionalNonPlaceholder,
  GOOGLE_CLIENT_ID: optionalNonPlaceholder,
  PLATFORM_COMMISSION_PERCENT: z.coerce.number().min(0).max(100).default(15),
  KYC_WINDOW_HOURS: z.coerce.number().int().min(1).max(168).default(24),
  RESERVATION_TTL_MINUTES: z.coerce.number().int().min(5).max(60).default(15),
});

const productionSecret = z
  .string()
  .trim()
  .min(32, 'Must be at least 32 characters')
  .refine((value) => !value.toLowerCase().startsWith('dev_'), 'Must not use a development secret')
  .refine(
    (value) => !value.toLowerCase().includes('placeholder'),
    'Must not be a placeholder value'
  );

export const productionEnvSchema = z.object({
  MONGODB_URI: mongoUriSchema.refine(
    (value) => !/(?:placeholder|<[^>]+>)/i.test(value),
    'Must not be a placeholder connection string'
  ),
  CORS_ORIGIN: z
    .string()
    .trim()
    .url()
    .refine((value) => new URL(value).origin === value, 'Must be an origin without a path'),
  JWT_ACCESS_SECRET: productionSecret,
  JWT_REFRESH_SECRET: productionSecret,
  COOKIE_SECRET: productionSecret,
  CLOUDINARY_CLOUD_NAME: nonPlaceholder.refine(
    (value) => value !== 'rentease_test_cloud',
    'Must not use the example Cloudinary cloud'
  ),
  CLOUDINARY_API_KEY: nonPlaceholder.refine(
    (value) => value !== 'test_api_key_123456789',
    'Must not use the example Cloudinary API key'
  ),
  CLOUDINARY_API_SECRET: nonPlaceholder.refine(
    (value) => value !== 'test_api_secret_abcdefghijk',
    'Must not use the example Cloudinary API secret'
  ),
  RAZORPAY_KEY_ID: nonPlaceholder,
  RAZORPAY_KEY_SECRET: nonPlaceholder,
  RAZORPAY_WEBHOOK_SECRET: optionalNonPlaceholder,
  GOOGLE_CLIENT_ID: optionalNonPlaceholder,
});

export function formatEnvironmentIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const key = issue.path.length > 0 ? issue.path.map(String).join('.') : 'environment';
    return `${key}: ${issue.message}`;
  });
}

function reportInvalidEnvironment(error: z.ZodError): never {
  const issues = formatEnvironmentIssues(error);
  console.error(
    `❌ FATAL: Invalid environment variable configuration:\n${issues
      .map((issue) => `  - ${issue}`)
      .join('\n')}`
  );
  process.exit(1);
}

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  reportInvalidEnvironment(parsed.error);
}

if (parsed.data.NODE_ENV === 'production') {
  const productionParsed = productionEnvSchema.safeParse(process.env);
  if (!productionParsed.success) {
    reportInvalidEnvironment(productionParsed.error);
  }
}

export const env = parsed.data;
export type Env = z.infer<typeof envSchema>;
