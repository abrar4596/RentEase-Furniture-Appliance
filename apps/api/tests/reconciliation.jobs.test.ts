import { afterEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { checkoutService } from '../src/services/checkout.service.js';
import { reconcileExpiredInventoryLocks } from '../src/jobs/reconciliation.jobs.js';
import { logger } from '../src/utils/logger.js';
import { getTestMongoUri } from './global-setup.js';

describe('background reconciliation jobs', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('skips expired-lock reconciliation while MongoDB is disconnected', async () => {
    const wasConnected = mongoose.connection.readyState === 1;
    if (wasConnected) await mongoose.disconnect();

    const reconcile = vi.spyOn(checkoutService, 'reconcileExpiredLocks');
    const debug = vi.spyOn(logger, 'debug');

    try {
      for (const state of [
        { readyState: 0, readyStateName: 'disconnected' },
        { readyState: 2, readyStateName: 'connecting' },
      ] as const) {
        mongoose.connection.readyState = state.readyState;
        await expect(reconcileExpiredInventoryLocks()).resolves.toBeUndefined();
        expect(debug).toHaveBeenCalledWith(
          { readyState: state.readyState, readyStateName: state.readyStateName },
          'Skipping Expired inventory lock reconciliation: MongoDB is not connected'
        );
      }

      expect(reconcile).not.toHaveBeenCalled();
    } finally {
      mongoose.connection.readyState = 0;
      if (wasConnected) await mongoose.connect(getTestMongoUri());
    }
  });
});
