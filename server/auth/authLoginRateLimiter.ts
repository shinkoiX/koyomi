const maxFailedAttempts = 5;
const failedAttemptWindowMs = 15 * 60 * 1000;

interface LoginAttemptRecord {
  failedAttempts: number;
  firstFailedAt: number;
}

const loginAttemptsByKey = new Map<string, LoginAttemptRecord>();

export class AuthLoginRateLimitError extends Error {
  constructor() {
    super('Too many failed sign-in attempts. Try again later.');
    this.name = 'AuthLoginRateLimitError';
  }
}

export function assertAuthLoginAllowed(key: string, now = Date.now()) {
  const record = getActiveRecord(key, now);

  if (record?.failedAttempts && record.failedAttempts >= maxFailedAttempts) {
    throw new AuthLoginRateLimitError();
  }
}

export function recordFailedAuthLogin(key: string, now = Date.now()) {
  const record = getActiveRecord(key, now);

  if (!record) {
    loginAttemptsByKey.set(key, {
      failedAttempts: 1,
      firstFailedAt: now,
    });
    return;
  }

  record.failedAttempts += 1;
}

export function clearFailedAuthLogins(key: string) {
  loginAttemptsByKey.delete(key);
}

export function clearAuthLoginRateLimits() {
  loginAttemptsByKey.clear();
}

function getActiveRecord(key: string, now: number) {
  const record = loginAttemptsByKey.get(key);

  if (!record) {
    return null;
  }

  if (now - record.firstFailedAt >= failedAttemptWindowMs) {
    loginAttemptsByKey.delete(key);
    return null;
  }

  return record;
}
