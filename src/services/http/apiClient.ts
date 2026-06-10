import {messages} from '@/i18n';
import {getAuthHeader} from '@/features/auth/models/authSession';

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
  headers.set('Accept', 'application/json');

  const authHeader = getAuthHeader();

  if (authHeader && !headers.has('Authorization')) {
    headers.set('Authorization', authHeader.Authorization);
  }

  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(input, {...init, headers});
  const contentType = response.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json')
    ? ((await response.json()) as unknown)
    : await response.text();

  if (!response.ok) {
    throw new ApiError(extractErrorMessage(payload), response.status);
  }

  return payload as T;
}

function extractErrorMessage(payload: unknown) {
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
