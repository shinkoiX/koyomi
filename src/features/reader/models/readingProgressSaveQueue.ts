export interface ReadingProgressSaveQueue<T> {
  enqueue: (value: T) => Promise<void>;
}

export function createReadingProgressSaveQueue<T>(
  save: (value: T) => Promise<unknown>,
): ReadingProgressSaveQueue<T> {
  let drainPromise: Promise<void> | null = null;
  let pendingValue: T | undefined;

  return {
    enqueue(value) {
      pendingValue = value;

      if (drainPromise === null) {
        drainPromise = drain().finally(() => {
          drainPromise = null;
        });
      }

      return drainPromise;
    },
  };

  async function drain() {
    while (pendingValue !== undefined) {
      const value = pendingValue;

      pendingValue = undefined;

      try {
        await save(value);
      } catch {
        // Progress persistence is best-effort; a later queued position should still be saved.
      }
    }
  }
}
