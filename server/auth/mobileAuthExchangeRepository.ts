import {randomBytes} from 'node:crypto';

interface MobileAuthExchange {
  authToken: string;
  expiresAt: number;
}

const exchangeTtlMs = 5 * 60 * 1000;
const exchanges = new Map<string, MobileAuthExchange>();

export function createMobileAuthExchange(authToken: string, now = Date.now()) {
  deleteExpiredMobileAuthExchanges(now);
  const code = randomBytes(32).toString('base64url');
  exchanges.set(code, {
    authToken,
    expiresAt: now + exchangeTtlMs,
  });
  return code;
}

export function consumeMobileAuthExchange(code: string, now = Date.now()) {
  const exchange = exchanges.get(code);
  exchanges.delete(code);

  if (!exchange || exchange.expiresAt <= now) {
    return null;
  }

  return exchange.authToken;
}

export function deleteExpiredMobileAuthExchanges(now = Date.now()) {
  for (const [code, exchange] of exchanges) {
    if (exchange.expiresAt <= now) {
      exchanges.delete(code);
    }
  }
}
