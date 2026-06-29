import {messages} from '@/i18n';
import {getCsrfHeader} from '@/features/auth/models/authSession';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(input: RequestInfo | URL, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  const method = init?.method?.toUpperCase() ?? 'GET';
  headers.set('Accept', 'application/json');

  const csrfHeader = getCsrfHeader();

  if (csrfHeader && isUnsafeMethod(method) && !headers.has('X-Koyomi-CSRF')) {
    headers.set('X-Koyomi-CSRF', csrfHeader['X-Koyomi-CSRF']);
  }

  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(input, {
    ...init,
    credentials: init?.credentials ?? 'same-origin',
    headers,
  });
  const contentType = response.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json')
    ? ((await response.json()) as unknown)
    : await response.text();

  if (!response.ok) {
    throw new ApiError(extractApiErrorMessage(payload), response.status);
  }

  return payload as T;
}

function isUnsafeMethod(method: string) {
  return !['GET', 'HEAD', 'OPTIONS'].includes(method);
}

export function extractApiErrorMessage(payload: unknown) {
  if (typeof payload === 'string' && payload) {
    return payload;
  }

  if (
    typeof payload === 'object' &&
    payload !== null &&
    'error' in payload &&
    typeof payload.error === 'string'
  ) {
    return payload.error;
  }

  return messages.common.requestFailed;
}
