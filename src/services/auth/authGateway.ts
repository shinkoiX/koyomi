import {apiRequest} from '@/services/http/apiClient';
import type {AuthMode} from '@/features/auth/models/authMode';
import type {AuthSession} from '@/features/auth/models/authSession';

interface AuthConfigResponse {
  mode: AuthMode;
}

interface LoginResponse {
  session: AuthSession;
}

interface LogoutResponse {
  redirectTo: string;
}

export function getAuthConfig() {
  return apiRequest<AuthConfigResponse>('/api/auth/config');
}

export function loginWithPassword(input: {password: string; username: string}) {
  return apiRequest<LoginResponse>('/api/auth/login', {
    body: JSON.stringify(input),
    method: 'POST',
  });
}

export function getCurrentAuthSession() {
  return apiRequest<LoginResponse>('/api/auth/session');
}

export async function logoutAuthSession() {
  return apiRequest<LogoutResponse | undefined>('/api/auth/session', {
    method: 'DELETE',
  });
}

export function getOidcSignInUrl() {
  const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  const search = new URLSearchParams({returnTo});
  return `/api/auth/oidc/login?${search}`;
}
