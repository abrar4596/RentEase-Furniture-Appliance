import { describe, expect, it } from 'vitest';
import { envSchema, formatEnvironmentIssues, productionEnvSchema } from '../src/config/env.js';

const validProductionEnvironment: Record<string, string> = {
  MONGODB_URI: 'mongodb+srv://app-user:unit-test-password@cluster.example.mongodb.net/rentease',
  CORS_ORIGIN: 'https://rentease.example.com',
  JWT_ACCESS_SECRET: `access-${'x'.repeat(40)}`,
  JWT_REFRESH_SECRET: `refresh-${'x'.repeat(40)}`,
  COOKIE_SECRET: `cookie-${'x'.repeat(40)}`,
  CLOUDINARY_CLOUD_NAME: 'rentease-prod-cloud',
  CLOUDINARY_API_KEY: 'unit-test-cloudinary-key',
  CLOUDINARY_API_SECRET: 'unit-test-cloudinary-secret',
  RAZORPAY_KEY_ID: 'rzp_unit_test_key',
  RAZORPAY_KEY_SECRET: 'unit-test-razorpay-secret',
  RAZORPAY_WEBHOOK_SECRET: 'unit-test-webhook-secret',
  GOOGLE_CLIENT_ID: 'unit-test.apps.googleusercontent.com',
};

describe('environment configuration', () => {
  it.each(['development', 'test'] as const)('retains non-production defaults in %s', (NODE_ENV) => {
    const parsed = envSchema.parse({ NODE_ENV });

    expect(parsed.MONGODB_URI).toBe('mongodb://127.0.0.1:27017/rentease_dev');
    expect(parsed.RAZORPAY_KEY_ID).toBe('rzp_test_placeholder_key_id');
    expect(parsed.RAZORPAY_WEBHOOK_SECRET).toBeUndefined();
    expect(parsed.GOOGLE_CLIENT_ID).toBeUndefined();
  });

  it('trims configured values before exposing them to the application', () => {
    const parsed = envSchema.parse({
      NODE_ENV: 'development',
      CORS_ORIGIN: ' https://rentease.example.com ',
      JWT_ACCESS_SECRET: ' access-secret-with-padding ',
      RAZORPAY_KEY_ID: ' rzp_test_key ',
      RAZORPAY_WEBHOOK_SECRET: '   ',
      GOOGLE_CLIENT_ID: ' client-id ',
    });

    expect(parsed.CORS_ORIGIN).toBe('https://rentease.example.com');
    expect(parsed.JWT_ACCESS_SECRET).toBe('access-secret-with-padding');
    expect(parsed.RAZORPAY_KEY_ID).toBe('rzp_test_key');
    expect(parsed.RAZORPAY_WEBHOOK_SECRET).toBeUndefined();
    expect(parsed.GOOGLE_CLIENT_ID).toBe('client-id');
  });

  it('accepts a complete production environment with strong secrets', () => {
    expect(productionEnvSchema.safeParse(validProductionEnvironment).success).toBe(true);
  });

  it('reports exact missing production keys without logging environment values', () => {
    const result = productionEnvSchema.safeParse({});

    expect(result.success).toBe(false);
    if (result.success) return;

    const issues = formatEnvironmentIssues(result.error);
    const issueKeys = issues.map((issue) => issue.split(':', 1)[0]);

    expect(issueKeys).toEqual(
      expect.arrayContaining([
        'MONGODB_URI',
        'CORS_ORIGIN',
        'JWT_ACCESS_SECRET',
        'JWT_REFRESH_SECRET',
        'COOKIE_SECRET',
        'CLOUDINARY_CLOUD_NAME',
        'CLOUDINARY_API_KEY',
        'CLOUDINARY_API_SECRET',
        'RAZORPAY_KEY_ID',
        'RAZORPAY_KEY_SECRET',
      ])
    );
    expect(issueKeys).not.toContain('RAZORPAY_WEBHOOK_SECRET');
    expect(issueKeys).not.toContain('GOOGLE_CLIENT_ID');
    expect(issues.join('\n')).not.toContain('unit-test');
  });

  it('accepts production startup when optional integration settings are omitted', () => {
    const withoutOptionalSettings = { ...validProductionEnvironment };
    delete withoutOptionalSettings.RAZORPAY_WEBHOOK_SECRET;
    delete withoutOptionalSettings.GOOGLE_CLIENT_ID;

    expect(productionEnvSchema.safeParse(withoutOptionalSettings).success).toBe(true);
  });

  it('normalizes empty optional production settings to undefined', () => {
    const result = productionEnvSchema.safeParse({
      ...validProductionEnvironment,
      RAZORPAY_WEBHOOK_SECRET: '   ',
      GOOGLE_CLIENT_ID: '',
    });

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.RAZORPAY_WEBHOOK_SECRET).toBeUndefined();
    expect(result.data.GOOGLE_CLIENT_ID).toBeUndefined();
  });

  it('rejects weak, development, placeholder, and malformed production values', () => {
    const secretValue = 'short-sensitive-test-value';
    const result = productionEnvSchema.safeParse({
      ...validProductionEnvironment,
      MONGODB_URI: 'mongodb+srv://<user>:<password>@<cluster>.mongodb.net/rentease',
      CORS_ORIGIN: 'https://rentease.example.com/api',
      JWT_ACCESS_SECRET: secretValue,
      JWT_REFRESH_SECRET: `dev_${'x'.repeat(40)}`,
      COOKIE_SECRET: `this-is-a-placeholder-${'x'.repeat(40)}`,
      RAZORPAY_KEY_ID: '',
      RAZORPAY_WEBHOOK_SECRET: 'placeholder-webhook-secret',
      GOOGLE_CLIENT_ID: 'placeholder-google-client-id',
    });

    expect(result.success).toBe(false);
    if (result.success) return;

    const issues = formatEnvironmentIssues(result.error);
    const issueKeys = issues.map((issue) => issue.split(':', 1)[0]);

    expect(issueKeys).toEqual(
      expect.arrayContaining([
        'MONGODB_URI',
        'CORS_ORIGIN',
        'JWT_ACCESS_SECRET',
        'JWT_REFRESH_SECRET',
        'COOKIE_SECRET',
        'RAZORPAY_KEY_ID',
        'RAZORPAY_WEBHOOK_SECRET',
        'GOOGLE_CLIENT_ID',
      ])
    );
    expect(issues.join('\n')).not.toContain(secretValue);
  });
});
