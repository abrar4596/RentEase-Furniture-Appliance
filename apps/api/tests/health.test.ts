import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { getTestMongoUri } from './global-setup.js';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import {
  getDatabaseConnectionErrorDetails,
  getDatabaseDiagnostics,
} from '../src/config/database.js';

describe('API Health & Base Middleware Integration Tests', () => {
  const app = createApp();

  beforeAll(async () => {
    await mongoose.connect(getTestMongoUri());
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  it('GET /health returns 200 with standard response envelope and X-Request-Id', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBeDefined();
    expect(res.body).toEqual({
      success: true,
      data: expect.objectContaining({
        status: 'OK',
        uptime: expect.any(Number),
        timestamp: expect.any(String),
        db: expect.stringMatching(/^(connected|connecting|disconnecting|disconnected)$/),
      }),
    });
  });

  it('GET /api/v1/health returns 200 matching versioned route', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('OK');
  });

  it('allows credentialed registration preflight from the configured web origin', async () => {
    const res = await request(app)
      .options('/api/v1/auth/register')
      .set('Origin', env.CORS_ORIGIN)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type');

    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe(env.CORS_ORIGIN);
    expect(res.headers['access-control-allow-credentials']).toBe('true');
    expect(res.headers['access-control-allow-methods']).toContain('POST');
  });

  it('returns 503 for database-backed API requests when MongoDB is disconnected', async () => {
    const wasConnected = mongoose.connection.readyState === 1;
    await mongoose.disconnect();
    try {
      expect(getDatabaseDiagnostics()).toMatchObject({
        readyState: 0,
        readyStateName: 'disconnected',
      });

      const res = await request(app).post('/api/v1/auth/register').send({
        email: 'offline@example.com',
        password: 'Password@123',
        name: 'Offline User',
      });

      expect(res.status).toBe(503);
      expect(res.body).toEqual({
        success: false,
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'Database is unavailable. Please try again later.',
        },
      });
    } finally {
      if (wasConnected) {
        await mongoose.connect(getTestMongoUri());
      }
    }
  });

  it('provides actionable guidance for a refused local MongoDB connection', () => {
    expect(
      getDatabaseConnectionErrorDetails(
        new Error('connect ECONNREFUSED 127.0.0.1:27017')
      )
    ).toMatchObject({
      errorName: 'Error',
      errorMessage: 'connect ECONNREFUSED 127.0.0.1:27017',
      action: expect.stringContaining('No MongoDB server accepted the connection'),
    });
  });

  it('propagates incoming X-Request-Id if provided', async () => {
    const customId = 'test-custom-request-id-12345';
    const res = await request(app).get('/health').set('X-Request-Id', customId);

    expect(res.headers['x-request-id']).toBe(customId);
  });

  it('returns standard 404 error envelope for nonexistent route', async () => {
    const res = await request(app).get('/non-existent-route');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'The requested endpoint does not exist',
      },
    });
  });
});
