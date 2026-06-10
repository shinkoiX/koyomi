import type {Request} from 'express';

export function getRequestAuthToken(request: Request) {
  return getBearerToken(request.header('authorization')) || getQueryAuthToken(request.query.authToken);
}

export function getBearerToken(authorizationHeader: string | undefined) {
  if (!authorizationHeader?.startsWith('Bearer ')) {
    return '';
  }

  return authorizationHeader.slice('Bearer '.length).trim();
}

function getQueryAuthToken(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}
