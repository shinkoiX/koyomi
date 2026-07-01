import {getCsrfHeader} from '@/features/auth/models/authSession';
import {messages} from '@/i18n';

import {ApiError, extractApiErrorMessage} from './apiClient';

export interface UploadProgress {
  loadedBytes: number;
  totalBytes: number;
}

export interface UploadRequestLimiter {
  run<T>(task: () => Promise<T>): Promise<T>;
}

export function uploadBinaryRequest<T>(
  input: string,
  init: {
    body: Blob;
    headers?: HeadersInit;
    method: 'POST' | 'PUT';
    onProgress?: (progress: UploadProgress) => void;
  },
) {
  return new Promise<T>((resolve, reject) => {
    const request = new XMLHttpRequest();
    const headers = new Headers(init.headers);
    const csrfHeader = getCsrfHeader();

    headers.set('Accept', 'application/json');

    if (csrfHeader && !headers.has('X-Koyomi-CSRF')) {
      headers.set('X-Koyomi-CSRF', csrfHeader['X-Koyomi-CSRF']);
    }

    request.open(init.method, input);
    request.withCredentials = true;

    headers.forEach((value, key) => {
      request.setRequestHeader(key, value);
    });

    request.upload.onprogress = (event) => {
      const totalBytes = event.lengthComputable ? event.total : init.body.size;

      init.onProgress?.({
        loadedBytes: Math.min(event.loaded, totalBytes),
        totalBytes,
      });
    };

    request.onload = () => {
      const payload = parseResponsePayload(
        request.responseText,
        request.getResponseHeader('content-type') ?? '',
      );

      if (request.status < 200 || request.status >= 300) {
        reject(new ApiError(extractApiErrorMessage(payload), request.status));
        return;
      }

      resolve(payload as T);
    };
    request.onerror = () => reject(new Error(messages.common.requestFailed));
    request.onabort = () => reject(new Error(messages.common.requestFailed));

    request.send(init.body);
  });
}

export function createUploadRequestLimiter(concurrency: number): UploadRequestLimiter {
  let activeCount = 0;
  const queue: Array<() => void> = [];

  function runNext() {
    const nextTask = queue.shift();

    if (nextTask) {
      nextTask();
    }
  }

  return {
    run(task) {
      return new Promise((resolve, reject) => {
        const startTask = () => {
          activeCount += 1;
          void task()
            .then(resolve, reject)
            .finally(() => {
              activeCount -= 1;
              runNext();
            });
        };

        if (activeCount < concurrency) {
          startTask();
          return;
        }

        queue.push(startTask);
      });
    },
  };
}

function parseResponsePayload(responseText: string, contentType: string) {
  if (!contentType.includes('application/json')) {
    return responseText;
  }

  try {
    return JSON.parse(responseText) as unknown;
  } catch {
    return null;
  }
}
