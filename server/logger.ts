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
  redact: {
    censor: '[redacted]',
    paths: [
      'absolutePath',
      'accessKey',
      'apiKey',
      'applicationId',
      'author',
      'externalUrl',
      'fallbackTitle',
      'fileName',
      'dataDirectoryPath',
      'databasePath',
      'description',
      'outputPath',
      'requestedRelativePath',
      'relativePath',
      'scanRoot',
      'shelfName',
      'sourceUrl',
      'storedPath',
      'title',
      'bookTitle',
      'uploadFileNameHeader',
      'uploadPathHeader',
      'uploadsPath',
      'url',
      'watchedPath',
      'err.path',
      'config.accessKey',
      'config.apiKey',
      'config.applicationId',
      'scanRoots[*].absolutePath',
    ],
  },
  serializers: {
    err: serializeLogError,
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

const sensitiveQueryParameterNames = new Set([
  '_sig',
  'authtoken',
  'path',
  'q',
  'query',
  'search',
  'sourceurl',
  'title',
  'url',
]);

export function sanitizeRequestPath(originalUrl: string) {
  try {
    const url = new URL(originalUrl, 'http://localhost');

    for (const parameterName of [...url.searchParams.keys()]) {
      if (sensitiveQueryParameterNames.has(parameterName.toLowerCase())) {
        url.searchParams.set(parameterName, 'redacted');
      }
    }

    return `${url.pathname}${url.search}`;
  } catch {
    return originalUrl.replace(
      /([?&](?:_sig|authToken|path|q|query|search|sourceUrl|title|url)=)[^&]*/gi,
      '$1redacted',
    );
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

function serializeLogError(error: Error) {
  const serializedError = pino.stdSerializers.err(error);

  return {
    ...serializedError,
    message: sanitizeErrorText(serializedError.message),
    stack: sanitizeErrorText(serializedError.stack),
  };
}

function sanitizeErrorText(value: string | undefined) {
  return value
    ?.replace(/https?:\/\/[^\s)'"<>]+/gi, '[redacted-url]')
    .replace(/(?:file:\/\/)?\/(?:[^\s)'"<>/]+\/)+[^\s)'"<>]*/g, '[redacted-path]')
    .replace(/[A-Za-z]:\\(?:[^\s)'"<>\\]+\\)+[^\s)'"<>]*/g, '[redacted-path]');
}
