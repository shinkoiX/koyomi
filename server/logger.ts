import {randomUUID} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import type {NextFunction, Request, Response} from 'express';
import pino, {type Bindings, type Logger} from 'pino';

import {dataDirectoryPath} from './dataPaths.js';

const serviceName = 'koyomi-server';
const shouldPrettyPrint = parseBooleanEnv(
  process.env.LOG_PRETTY,
  process.env.NODE_ENV !== 'production',
);
const shouldLogToStdout = parseBooleanEnv(process.env.LOG_STDOUT, true);
const logFilePath = resolveLogFilePath(process.env.LOG_FILE);
const loggerOptions: pino.LoggerOptions = {
  base: {service: serviceName},
  level: process.env.LOG_LEVEL?.trim() || 'info',
  serializers: {
    err: pino.stdSerializers.err,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
};
const prettyTransport = shouldPrettyPrint
  ? pino.transport({
      options: {
        colorize: true,
        ignore: 'pid,hostname',
        translateTime: 'SYS:standard',
      },
      target: 'pino-pretty',
    })
  : null;
const loggedSuccessMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const logStreams: pino.StreamEntry[] = [];

fs.mkdirSync(path.dirname(logFilePath), {recursive: true});
logStreams.push({
  stream: pino.destination({
    dest: logFilePath,
    sync: false,
  }),
});

if (shouldLogToStdout) {
  logStreams.push({
    stream: prettyTransport ?? process.stdout,
  });
}

export const logger = pino(loggerOptions, pino.multistream(logStreams));

export function createLogger(bindings: Bindings = {}): Logger {
  return logger.child(bindings);
}

export function requestLoggingMiddleware(request: Request, response: Response, next: NextFunction) {
  const requestId = getRequestHeaderValue(request, 'x-request-id') || randomUUID();
  const requestLogger = logger.child({
    method: request.method,
    path: sanitizeRequestPath(request.originalUrl),
    requestId,
  });
  const startedAt = process.hrtime.bigint();

  response.locals.requestId = requestId;
  response.locals.requestLogger = requestLogger;
  response.setHeader('x-request-id', requestId);
  response.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    const status = response.statusCode;

    if (status >= 500) {
      requestLogger.error({durationMs, status}, 'HTTP request failed');
      return;
    }

    if (status >= 400) {
      requestLogger.warn({durationMs, status}, 'HTTP request rejected');
      return;
    }

    if (shouldLogSuccessfulRequest(request)) {
      requestLogger.info({durationMs, status}, 'HTTP request completed');
    }
  });

  next();
}

function sanitizeRequestPath(originalUrl: string) {
  if (!originalUrl.includes('authToken=')) {
    return originalUrl;
  }

  try {
    const url = new URL(originalUrl, 'http://localhost');
    url.searchParams.set('authToken', 'redacted');
    return `${url.pathname}${url.search}`;
  } catch {
    return originalUrl.replace(/([?&]authToken=)[^&]*/g, '$1redacted');
  }
}

export function getRequestLogger(response: Response): Logger {
  const requestLogger = response.locals.requestLogger;
  return isLogger(requestLogger) ? requestLogger : logger;
}

export function getRequestId(response: Response) {
  const requestId = response.locals.requestId;
  return typeof requestId === 'string' && requestId ? requestId : '';
}

function getRequestHeaderValue(request: Request, headerName: string) {
  const value = request.header(headerName);
  return typeof value === 'string' ? value.trim() : '';
}

function shouldLogSuccessfulRequest(request: Request) {
  if (!loggedSuccessMethods.has(request.method.toUpperCase())) {
    return false;
  }

  return !isReadingProgressUpdateRequest(request);
}

function isReadingProgressUpdateRequest(request: Request) {
  return (
    request.method.toUpperCase() === 'PUT' &&
    /^\/api\/books\/[^/]+\/progress(?:[?#]|$)/.test(request.originalUrl)
  );
}

function parseBooleanEnv(value: string | undefined, fallback: boolean) {
  if (!value) {
    return fallback;
  }

  const normalizedValue = value.trim().toLowerCase();

  if (['1', 'true', 'yes', 'on'].includes(normalizedValue)) {
    return true;
  }

  if (['0', 'false', 'no', 'off'].includes(normalizedValue)) {
    return false;
  }

  return fallback;
}

function resolveLogFilePath(value: string | undefined) {
  const rawValue = value?.trim();

  if (!rawValue) {
    return path.join(dataDirectoryPath, 'logs', 'koyomi-server.log');
  }

  return path.isAbsolute(rawValue) ? rawValue : path.resolve(process.cwd(), rawValue);
}

function isLogger(value: unknown): value is Logger {
  return typeof value === 'object' && value !== null && 'child' in value;
}
