import { getDatabaseDiagnostics } from '../config/database.js';
import { logger } from '../utils/logger.js';
import { checkoutService } from '../services/checkout.service.js';

async function runWhenDatabaseConnected(jobName: string, run: () => Promise<void>): Promise<void> {
  const { readyState, readyStateName } = getDatabaseDiagnostics();
  if (readyState !== 1) {
    logger.debug({ readyState, readyStateName }, `Skipping ${jobName}: MongoDB is not connected`);
    return;
  }

  await run();
}

export async function reconcileExpiredInventoryLocks(): Promise<void> {
  await runWhenDatabaseConnected('Expired inventory lock reconciliation', async () => {
    const units = await checkoutService.reconcileExpiredLocks();
    if (units > 0) logger.info({ units }, 'Reconciled expired inventory locks');
  });
}

export async function reconcileOverdueRentalInvoices(): Promise<void> {
  await runWhenDatabaseConnected('Rental overdue reconciliation', async () => {
    const count = await checkoutService.markOverdueInvoices();
    if (count > 0) logger.info({ invoices: count }, 'Marked overdue rental invoices');
  });
}
