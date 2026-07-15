const defaultUpstreamTimeoutMs = 30_000;
const defaultRetryBackoffMs = [100, 300] as const;
const retryableStatuses = new Set([408, 425, 429, 500, 502, 503, 504]);

export async function fetchWithTimeout(
  input: string | URL | Request,
  init: RequestInit = {},
  timeoutMs = getUpstreamTimeoutMs(),
) {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const signal = init.signal
    ? AbortSignal.any([init.signal, timeoutSignal])
    : timeoutSignal;

  return await fetch(input, {...init, signal});
}

export async function fetchWithTransientRetry(
  input: string | URL | Request,
  init: RequestInit = {},
  options: {
    onRetry?: (details: {attempt: number; delayMs: number; status?: number}) => void;
    retryBackoffMs?: readonly number[];
    timeoutMs?: number;
  } = {},
) {
  const retryBackoffMs = options.retryBackoffMs ?? defaultRetryBackoffMs;

  for (let attemptIndex = 0; attemptIndex <= retryBackoffMs.length; attemptIndex += 1) {
    try {
      const response = await fetchWithTimeout(input, init, options.timeoutMs);

      if (!isRetryableUpstreamStatus(response.status) || attemptIndex === retryBackoffMs.length) {
        return response;
      }

      const delayMs = getUpstreamRetryDelayMs(response, retryBackoffMs[attemptIndex] ?? 0);
      options.onRetry?.({attempt: attemptIndex + 1, delayMs, status: response.status});
      await response.body?.cancel();
      await sleep(delayMs);
    } catch (error) {
      if (init.signal?.aborted || attemptIndex === retryBackoffMs.length) {
        throw error;
      }

      const delayMs = retryBackoffMs[attemptIndex] ?? 0;
      options.onRetry?.({attempt: attemptIndex + 1, delayMs});
      await sleep(delayMs);
    }
  }

  throw new Error('Upstream retry loop exited unexpectedly.');
}

export async function fetchTextWithTransientRetry(input: {
  init?: RequestInit;
  requestName: string;
  url: string;
}) {
  const response = await fetchWithTransientRetry(input.url, input.init);

  if (!response.ok) {
    throw new Error(`${input.requestName} request failed with HTTP ${response.status}.`);
  }

  return await response.text();
}

export function isRetryableUpstreamStatus(status: number) {
  return retryableStatuses.has(status);
}

export function getUpstreamRetryDelayMs(response: Response, fallbackMs: number) {
  const retryAfter = response.headers.get('retry-after');
  const retryAfterSeconds = retryAfter ? Number(retryAfter) : Number.NaN;

  if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds >= 0) {
    return Math.min(Math.ceil(retryAfterSeconds * 1000), 30_000);
  }

  return fallbackMs;
}

export function getUpstreamTimeoutMs() {
  return readTimeoutEnvironmentVariable('KOYOMI_UPSTREAM_TIMEOUT_MS', defaultUpstreamTimeoutMs);
}

export function readTimeoutEnvironmentVariable(name: string, fallback: number) {
  const rawValue = process.env[name]?.trim();

  if (!rawValue) {
    return fallback;
  }

  const value = Number(rawValue);

  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive safe integer.`);
  }

  return value;
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}
