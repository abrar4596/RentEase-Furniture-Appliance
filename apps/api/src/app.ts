import express, { Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { requestIdMiddleware } from './middleware/request-id.js';
import { errorHandler, NotFoundError } from './middleware/error-handler.js';
import { requireDatabaseConnection } from './middleware/database-availability.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.routes.js';
import { cityRouter } from './routes/city.routes.js';
import { vendorRouter } from './routes/vendor.routes.js';
import { productRouter } from './routes/product.routes.js';
import { uploadRouter } from './routes/upload.routes.js';
import { catalogRouter } from './routes/catalog.routes.js';
import { cartRouter } from './routes/cart.routes.js';
import { addressRouter } from './routes/address.routes.js';
import { checkoutRouter } from './routes/checkout.routes.js';
import { orderRouter } from './routes/order.routes.js';
import { payoutRouter } from './routes/payout.routes.js';
import { adminRouter } from './routes/admin.routes.js';

const corsOrigins = new Set([env.CORS_ORIGIN]);
if (env.NODE_ENV === 'development') {
  corsOrigins.add('http://localhost:3000');
  corsOrigins.add('http://127.0.0.1:3000');
}

export function createApp(): Express {
  const app = express();

  // Security HTTP headers
  app.use(helmet());

  // Strict CORS policy
  app.use(
    cors({
      origin: Array.from(corsOrigins),
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    })
  );

  // Correlation request ID tracking
  app.use(requestIdMiddleware);

  // Cookie Parser
  app.use(cookieParser(env.COOKIE_SECRET));

  // Global Rate Limiting
  const limiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.NODE_ENV === 'test' ? 10000 : env.RATE_LIMIT_MAX_REQUESTS,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests from this IP. Please try again later.',
      },
    },
  });
  app.use('/api/', limiter);

  // Body parser with payload size limit
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, body) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = Buffer.from(body);
      },
    })
  );
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Routes
  app.use('/', healthRouter);
  app.use('/api/v1', healthRouter);
  app.use('/api/v1', requireDatabaseConnection);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/cities', cityRouter);
  app.use('/api/v1/vendors', vendorRouter);
  app.use('/api/v1/products', productRouter);
  app.use('/api/v1/catalog', catalogRouter);
  app.use('/api/v1/cart', cartRouter);
  app.use('/api/v1/addresses', addressRouter);
  app.use('/api/v1/orders', orderRouter);
  app.use('/api/v1/payments', checkoutRouter);
  app.use('/api/v1/uploads', uploadRouter);
  app.use('/api/v1/payouts', payoutRouter);
  app.use('/api/v1/admin', adminRouter);

  // 404 Handler
  app.use((_req, _res, next) => {
    next(new NotFoundError('The requested endpoint does not exist'));
  });

  // Centralized Error Handler
  app.use(errorHandler);

  return app;
}
