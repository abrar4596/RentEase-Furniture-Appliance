import { createApp } from './app.js';
import { env } from './config/env.js';
import {
  connectDatabase,
  disconnectDatabase,
  getDatabaseConnectionErrorDetails,
  getDatabaseDiagnostics,
  getDbStatus,
} from './config/database.js';
import { logger } from './utils/logger.js';
import { cityService } from './services/city.service.js';
import {
  reconcileExpiredInventoryLocks,
  reconcileOverdueRentalInvoices,
} from './jobs/reconciliation.jobs.js';

async function bootstrap(): Promise<void> {
  const app = createApp();

  const server = app.listen(env.PORT, () => {
    logger.info(
      {
        port: env.PORT,
        environment: env.NODE_ENV,
        corsOrigin: env.CORS_ORIGIN,
        database: getDbStatus(),
      },
      `🚀 RentEase API server listening on http://localhost:${env.PORT}`
    );
  });
  server.on('error', (error: Error) => {
    logger.error(
      { port: env.PORT, errorName: error.name, errorMessage: error.message },
      'Failed to listen for API requests'
    );
    process.exit(1);
  });

  let isShuttingDown = false;
  let databaseRetryTimer: NodeJS.Timeout | undefined;

  function scheduleDatabaseRetry(): void {
    if (!isShuttingDown) {
      databaseRetryTimer = setTimeout(connectDatabaseInBackground, 5000);
      databaseRetryTimer.unref();
    }
  }

  async function connectDatabaseInBackground(): Promise<void> {
    try {
      await connectDatabase();
    } catch (error: unknown) {
      logger.error(
        {
          ...getDatabaseDiagnostics(),
          ...getDatabaseConnectionErrorDetails(error),
        },
        'MongoDB connection failed; retrying in 5 seconds'
      );
      scheduleDatabaseRetry();
      return;
    }

    try {
      await cityService.seedCities();
    } catch (error: unknown) {
      logger.error({ err: error }, 'Failed to initialize the Indian city directory');
      scheduleDatabaseRetry();
    }
  }

  connectDatabaseInBackground();

  let reconciliationTimer: NodeJS.Timeout | undefined;
  let overdueInvoiceTimer: NodeJS.Timeout | undefined;

  if (env.NODE_ENV !== 'test') {
    reconciliationTimer = setInterval(() => {
      void reconcileExpiredInventoryLocks().catch((error: unknown) =>
        logger.error({ err: error }, 'Expired inventory lock reconciliation failed')
      );
    }, 60 * 1000);
    reconciliationTimer.unref();
    overdueInvoiceTimer = setInterval(
      () => {
        void reconcileOverdueRentalInvoices().catch((error: unknown) =>
          logger.error({ err: error }, 'Rental overdue reconciliation failed')
        );
      },
      5 * 60 * 1000
    );
    overdueInvoiceTimer.unref();
  }

  // Graceful shutdown handling
  function gracefulShutdown(signal: string): void {
    if (isShuttingDown) return;
    isShuttingDown = true;
    logger.info({ signal }, `Received ${signal}. Initiating graceful shutdown...`);
    if (databaseRetryTimer) clearTimeout(databaseRetryTimer);
    if (reconciliationTimer) clearInterval(reconciliationTimer);
    if (overdueInvoiceTimer) clearInterval(overdueInvoiceTimer);

    server.close((error) => {
      if (error) {
        logger.error({ err: error }, 'Failed to close HTTP server cleanly');
        process.exit(1);
        return;
      }

      void disconnectDatabase()
        .then(() => {
          logger.info('HTTP server and database connections closed');
          logger.info('Process terminated gracefully');
          process.exit(0);
        })
        .catch((disconnectError: unknown) => {
          logger.error({ err: disconnectError }, 'Failed to disconnect from MongoDB cleanly');
          process.exit(1);
        });
    });

    // Force exit if not terminated within 10s
    setTimeout(() => {
      logger.error('Forcefully terminating process after timeout');
      process.exit(1);
    }, 10000).unref();
  }

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

bootstrap().catch((err: unknown) => {
  logger.error(
    {
      ...getDatabaseDiagnostics(),
      ...getDatabaseConnectionErrorDetails(err),
    },
    'API startup aborted because server initialization failed'
  );
  process.exit(1);
});
