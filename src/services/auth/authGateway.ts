import {apiRequest} from '@/services/http/apiClient';
import type {AuthSession} from '@/features/auth/models/authSession';

interface LoginResponse {
  session: AuthSession;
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
  await apiRequest('/api/auth/session', {
    method: 'DELETE',
  });
}
