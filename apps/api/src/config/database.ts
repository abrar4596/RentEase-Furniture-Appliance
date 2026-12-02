import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let connectionPromise: Promise<typeof mongoose> | null = null;

function getMongoConnectionUri(): string {
  return env.MONGODB_URI.replace(
    /^(mongodb:\/\/)(?:([^/?#@]+)@)?localhost(?=[:/?#])/i,
    (_match, scheme: string, credentials?: string) =>
      `${scheme}${credentials ? `${credentials}@` : ''}127.0.0.1`
  );
}

function getMongoTarget(): { host: string; port: string; dbName: string } {
  const uri = getMongoConnectionUri();
  const schemeEnd = uri.indexOf('://');
  if (schemeEnd < 0) return { host: 'unknown', port: 'unknown', dbName: 'unknown' };

  const scheme = uri.slice(0, schemeEnd);
  const remainder = uri.slice(schemeEnd + 3);
  const authorityEnd = remainder.search(/[/?#]/);
  const authority =
    authorityEnd < 0 ? remainder : remainder.slice(0, authorityEnd);
  const hosts = authority
    .slice(authority.lastIndexOf('@') + 1)
    .split(',')
    .filter(Boolean);
  const parsedHosts = hosts.map((address) => {
    if (address.startsWith('[')) {
      const closingBracket = address.indexOf(']');
      if (closingBracket < 0) return { host: address, port: 'unknown' };
      return {
        host: address.slice(1, closingBracket),
        port: address.slice(closingBracket + 1).replace(/^:/, '') || '27017',
      };
    }

    const firstColon = address.indexOf(':');
    const lastColon = address.lastIndexOf(':');
    if (firstColon >= 0 && firstColon === lastColon) {
      return {
        host: address.slice(0, lastColon),
        port: address.slice(lastColon + 1) || '27017',
      };
    }
    return { host: address, port: '27017' };
  });
  const pathAndQuery = remainder.slice(authority.length);
  const dbName =
    pathAndQuery.split(/[?#]/, 1)[0]?.replace(/^\/+/, '') || '(default)';

  return {
    host: parsedHosts.map(({ host }) => host).join(',') || 'unknown',
    port:
      scheme === 'mongodb+srv'
        ? 'SRV'
        : parsedHosts.map(({ port }) => port).join(',') || '27017',
    dbName,
  };
}

function getSafeErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return 'Unknown MongoDB connection error';
  return error.message.replace(/mongodb(?:\+srv)?:\/\/[^/\s@]+@/gi, 'mongodb://***@');
}

export function getDatabaseConnectionErrorDetails(error: unknown): {
  errorName: string;
  errorMessage: string;
  action: string;
} {
  const errorName = error instanceof Error ? error.name : 'UnknownError';
  const errorMessage = getSafeErrorMessage(error);
  const combinedMessage = `${errorName} ${errorMessage}`.toLowerCase();
  let action =
    'Verify MONGODB_URI, confirm the database is running and reachable, then review the MongoDB server logs.';

  if (combinedMessage.includes('econnrefused')) {
    const { host, port } = getMongoTarget();
    action =
      `No MongoDB server accepted the connection at ${host}:${port}. Start the local MongoDB service or verify the configured host and port.`;
  } else if (
    combinedMessage.includes('enotfound') ||
    combinedMessage.includes('eai_again')
  ) {
    action =
      'MongoDB hostname lookup failed. Verify the hostname in MONGODB_URI and check DNS/network connectivity.';
  } else if (
    combinedMessage.includes('authentication failed') ||
    combinedMessage.includes('bad auth')
  ) {
    action =
      'MongoDB rejected authentication. Verify the database username, password, authentication database, and user permissions.';
  } else if (combinedMessage.includes('server selection timed out')) {
    action =
      'MongoDB could not be reached before the selection timeout. Verify host/port, network access rules, and the Atlas IP allowlist if applicable.';
  }

  return { errorName, errorMessage, action };
}

function getReadyStateName(
  readyState: number
): 'disconnected' | 'connected' | 'connecting' | 'disconnecting' | 'unknown' {
  switch (readyState) {
    case 0:
      return 'disconnected';
    case 1:
      return 'connected';
    case 2:
      return 'connecting';
    case 3:
      return 'disconnecting';
    default:
      return 'unknown';
  }
}

export function getDatabaseDiagnostics(): {
  host: string;
  port: string;
  dbName: string;
  readyState: number;
  readyStateName: ReturnType<typeof getReadyStateName>;
} {
  const readyState = mongoose.connection.readyState;
  return {
    ...getMongoTarget(),
    readyState,
    readyStateName: getReadyStateName(readyState),
  };
}

mongoose.connection.on('error', (error: Error) => {
  logger.error(
    {
      ...getDatabaseDiagnostics(),
      ...getDatabaseConnectionErrorDetails(error),
    },
    'MongoDB connection error'
  );
});

mongoose.connection.on('disconnected', () => {
  logger.warn(getDatabaseDiagnostics(), 'MongoDB connection disconnected');
});

mongoose.connection.on('reconnected', () => {
  logger.info(getDatabaseDiagnostics(), 'MongoDB connection re-established');
});

export async function connectDatabase(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  if (mongoose.connection.readyState === 2) {
    await mongoose.connection.asPromise();
    return mongoose;
  }

  connectionPromise = mongoose.connect(getMongoConnectionUri(), {
    serverSelectionTimeoutMS: env.NODE_ENV === 'test' ? 2000 : 5000,
    connectTimeoutMS: 10000,
    ...(getMongoTarget().host.split(',').includes('127.0.0.1') ? { family: 4 } : {}),
  });

  try {
    await connectionPromise;
    logger.info(getDatabaseDiagnostics(), 'Connected to MongoDB');
    return mongoose;
  } finally {
    connectionPromise = null;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('Disconnected from MongoDB');
  }
}

export function getDbStatus(): 'connected' | 'connecting' | 'disconnecting' | 'disconnected' {
  switch (mongoose.connection.readyState) {
    case 1:
      return 'connected';
    case 2:
      return 'connecting';
    case 3:
      return 'disconnecting';
    case 0:
    default:
      return 'disconnected';
  }
}
