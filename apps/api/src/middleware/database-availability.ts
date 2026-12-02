import { NextFunction, Request, Response } from 'express';
import { getDatabaseDiagnostics, getDbStatus } from '../config/database.js';
import { ServiceUnavailableError } from './error-handler.js';
import { logger } from '../utils/logger.js';

export function requireDatabaseConnection(
  _req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (getDbStatus() !== 'connected') {
    const diagnostics = getDatabaseDiagnostics();
    logger.warn(
      {
        ...diagnostics,
        action: `Confirm MongoDB is running and accepting connections at ${diagnostics.host}:${diagnostics.port}.`,
      },
      'Rejected API request while MongoDB is unavailable'
    );
    next(new ServiceUnavailableError('Database is unavailable. Please try again later.'));
    return;
  }

  next();
}
