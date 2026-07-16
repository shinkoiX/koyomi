export type ImageWarmPriority = 'background' | 'critical';

interface ImageWarmRequest {
  priority: ImageWarmPriority;
  url: string;
}

export interface ImageWarmScheduler {
  schedule: (url: string, priority?: ImageWarmPriority) => void;
}

export function createImageWarmScheduler(
  loadImage: (url: string) => Promise<void>,
  concurrencyLimit = 3,
  pendingLimit = 48,
): ImageWarmScheduler {
  const activeUrls = new Set<string>();
  const pendingRequests: ImageWarmRequest[] = [];
  const pendingRequestsByUrl = new Map<string, ImageWarmRequest>();

  function schedule(url: string, priority: ImageWarmPriority = 'background') {
    if (activeUrls.has(url)) {
      return;
    }

    const pendingRequest = pendingRequestsByUrl.get(url);

    if (pendingRequest) {
      if (priority === 'critical' && pendingRequest.priority !== 'critical') {
        pendingRequest.priority = 'critical';
        sortPendingRequests();
      }

      return;
    }

    if (pendingRequests.length >= pendingLimit) {
      if (priority === 'background') {
        return;
      }

      const backgroundRequestIndex = findLastBackgroundRequestIndex();

      if (backgroundRequestIndex === -1) {
        return;
      }

      const [discardedRequest] = pendingRequests.splice(backgroundRequestIndex, 1);
      pendingRequestsByUrl.delete(discardedRequest.url);
    }

    const request = {priority, url};
    pendingRequests.push(request);
    pendingRequestsByUrl.set(url, request);
    sortPendingRequests();
    drainQueue();
  }

  function drainQueue() {
    while (activeUrls.size < concurrencyLimit && pendingRequests.length > 0) {
      const request = pendingRequests.shift() as ImageWarmRequest;
      pendingRequestsByUrl.delete(request.url);
      activeUrls.add(request.url);

      void loadImage(request.url).finally(() => {
        activeUrls.delete(request.url);
        drainQueue();
      });
    }
  }

  function sortPendingRequests() {
    pendingRequests.sort((left, right) => (
      left.priority === right.priority
        ? 0
        : left.priority === 'critical' ? -1 : 1
    ));
  }

  function findLastBackgroundRequestIndex() {
    for (let index = pendingRequests.length - 1; index >= 0; index -= 1) {
      if (pendingRequests[index].priority === 'background') {
        return index;
      }
    }

    return -1;
  }

  return {schedule};
}
