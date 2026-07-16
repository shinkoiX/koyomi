interface PendingReaderRequest<T> {
  abortController: AbortController;
  promise: Promise<T>;
}

export interface AbortableReaderRequestCache<T> {
  abort: (key: string) => void;
  abortAll: () => void;
  abortExcept: (retainedKeys: Set<string>) => void;
  getOrCreate: (key: string, load: (signal: AbortSignal) => Promise<T>) => Promise<T>;
  getPendingRequestCount: () => number;
}

export function createAbortableReaderRequestCache<T>(): AbortableReaderRequestCache<T> {
  const pendingRequests = new Map<string, PendingReaderRequest<T>>();

  function getOrCreate(key: string, load: (signal: AbortSignal) => Promise<T>) {
    const pendingRequest = pendingRequests.get(key);

    if (pendingRequest) {
      return pendingRequest.promise;
    }

    const abortController = new AbortController();
    const promise = load(abortController.signal);
    const nextRequest = {abortController, promise};

    pendingRequests.set(key, nextRequest);
    promise.then(
      () => removeSettledRequest(key, nextRequest),
      () => removeSettledRequest(key, nextRequest),
    );
    return promise;
  }

  function abort(key: string) {
    const pendingRequest = pendingRequests.get(key);

    if (!pendingRequest) {
      return;
    }

    pendingRequests.delete(key);
    pendingRequest.abortController.abort();
  }

  function abortExcept(retainedKeys: Set<string>) {
    for (const key of pendingRequests.keys()) {
      if (!retainedKeys.has(key)) {
        abort(key);
      }
    }
  }

  function abortAll() {
    for (const key of [...pendingRequests.keys()]) {
      abort(key);
    }
  }

  function removeSettledRequest(key: string, request: PendingReaderRequest<T>) {
    if (pendingRequests.get(key) === request) {
      pendingRequests.delete(key);
    }
  }

  return {
    abort,
    abortAll,
    abortExcept,
    getOrCreate,
    getPendingRequestCount: () => pendingRequests.size,
  };
}

export function isReaderRequestAbortError(error: unknown) {
  return error instanceof Error && error.name === 'AbortError';
}
