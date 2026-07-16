const maxFailedAttempts = 5;
const maxGlobalFailedAttempts = 100;
const failedAttemptWindowMs = 15 * 60 * 1000;
const defaultMaxTrackedLoginKeys = 10_000;

export const globalAuthLoginRateLimitKey = 'global';

interface LoginAttemptRecord {
  failedAttempts: number;
  firstFailedAt: number;
}

const loginAttemptsByKey = new Map<string, LoginAttemptRecord>();
const cleanupTimer = setInterval(() => {
  removeExpiredRecords(Date.now());
}, failedAttemptWindowMs);

cleanupTimer.unref();

export class AuthLoginRateLimitError extends Error {
  constructor() {
    super('Too many failed sign-in attempts. Try again later.');
    this.name = 'AuthLoginRateLimitError';
  }
}

export function assertAuthLoginAllowed(keys: string | readonly string[], now = Date.now()) {
  for (const key of toKeys(keys)) {
    const record = getActiveRecord(key, now);

    if (record?.failedAttempts && record.failedAttempts >= getMaxFailedAttempts(key)) {
      throw new AuthLoginRateLimitError();
    }
  }
}

export function recordFailedAuthLogin(keys: string | readonly string[], now = Date.now()) {
  for (const key of toKeys(keys)) {
    const record = getActiveRecord(key, now);

    if (!record) {
      if (!makeRoomForLoginAttempt(key, now)) {
        continue;
      }

      loginAttemptsByKey.set(key, {
        failedAttempts: 1,
        firstFailedAt: now,
      });
      continue;
    }

    record.failedAttempts += 1;
  }
}

export function clearFailedAuthLogins(keys: string | readonly string[]) {
  for (const key of toKeys(keys)) {
    loginAttemptsByKey.delete(key);
  }
}

export function clearAuthLoginRateLimits() {
  loginAttemptsByKey.clear();
}

export function getAuthLoginRateLimitRecordCount() {
  return loginAttemptsByKey.size;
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

function getMaxFailedAttempts(key: string) {
  return key === globalAuthLoginRateLimitKey ? maxGlobalFailedAttempts : maxFailedAttempts;
}

function toKeys(keys: string | readonly string[]) {
  return typeof keys === 'string' ? [keys] : keys;
}

function makeRoomForLoginAttempt(newKey: string, now: number) {
  removeExpiredRecords(now);
  const maxTrackedLoginKeys = getMaxTrackedLoginKeys();

  while (loginAttemptsByKey.size >= maxTrackedLoginKeys) {
    const oldestKey = [...loginAttemptsByKey.keys()].find((key) => (
      newKey === globalAuthLoginRateLimitKey || key !== globalAuthLoginRateLimitKey
    ));

    if (!oldestKey) {
      return false;
    }

    loginAttemptsByKey.delete(oldestKey);
  }

  return true;
}

function removeExpiredRecords(now: number) {
  for (const [key, record] of loginAttemptsByKey) {
    if (now - record.firstFailedAt >= failedAttemptWindowMs) {
      loginAttemptsByKey.delete(key);
    }
  }
}

function getMaxTrackedLoginKeys() {
  const rawValue = process.env.KOYOMI_AUTH_RATE_LIMIT_MAX_KEYS?.trim();

  if (!rawValue) {
    return defaultMaxTrackedLoginKeys;
  }

  const value = Number(rawValue);

  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error('KOYOMI_AUTH_RATE_LIMIT_MAX_KEYS must be a positive safe integer.');
  }

  return value;
}
