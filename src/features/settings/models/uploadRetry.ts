import {ApiError} from '@/services/http/apiClient';

interface RunUploadWithRetriesOptions<TResult> {
  createInactiveError: () => Error;
  isActive: () => boolean;
  maxAttempts: number;
  onAttemptStart: (attempt: number, maxAttempts: number) => void;
  onRetryScheduled: (nextAttempt: number, maxAttempts: number) => void;
  runAttempt: (attempt: number) => Promise<TResult>;
  waitForRetry: (failedAttempt: number) => Promise<void>;
}

export async function runUploadWithRetries<TResult>({
  createInactiveError,
  isActive,
  maxAttempts,
  onAttemptStart,
  onRetryScheduled,
  runAttempt,
  waitForRetry,
}: RunUploadWithRetriesOptions<TResult>) {
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (!isActive()) {
      throw lastError ?? createInactiveError();
    }

    onAttemptStart(attempt, maxAttempts);

    try {
      return await runAttempt(attempt);
    } catch (error) {
      lastError = error;

      if (attempt === maxAttempts || !isRetryableUploadError(error)) {
        throw error;
      }

      onRetryScheduled(attempt + 1, maxAttempts);
      await waitForRetry(attempt);
    }
  }

  throw lastError ?? createInactiveError();
}

export function isRetryableUploadError(error: unknown) {
  return !(error instanceof ApiError) || error.status >= 500;
}
