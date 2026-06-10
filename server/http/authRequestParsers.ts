import type {AuthLoginInput} from '../auth/authService.js';

export function parseAuthLoginInput(body: unknown):
  | {success: true; data: AuthLoginInput}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (typeof body.username !== 'string' || !body.username.trim()) {
    return {success: false, error: 'Username is required.'};
  }

  if (typeof body.password !== 'string' || !body.password) {
    return {success: false, error: 'Password is required.'};
  }

  return {
    success: true,
    data: {
      password: body.password,
      username: body.username.trim(),
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
