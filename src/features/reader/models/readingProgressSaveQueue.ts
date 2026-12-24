export interface ReadingProgressSaveQueue<T> {
  enqueue: (value: T) => Promise<boolean>;
}

// Coalesce only within a book. The result reports whether its latest pending position was accepted.
export function createReadingProgressSaveQueue<T>(
  save: (value: T) => Promise<unknown>,
  keyOf: (value: T) => string = () => '',
): ReadingProgressSaveQueue<T> {
  const active = new Map<string, {pending?: T; done: Promise<boolean>}>();

  function enqueue(value: T) {
    const key = keyOf(value);
    const existing = active.get(key);
    if (existing) {
      existing.pending = value;
      return existing.done;
    }

    const entry = {pending: value as T | undefined, done: Promise.resolve(false)};
    active.set(key, entry);
    entry.done = drain(key, entry);
    return entry.done;
  }

  async function drain(key: string, entry: {pending?: T}) {
    let saved = false;
    while (entry.pending !== undefined) {
      const value = entry.pending;
      entry.pending = undefined;
      try {
        await save(value);
        saved = true;
      } catch {
        saved = false;
      }
    }
    active.delete(key);
    return saved;
  }

  return {enqueue};
}
