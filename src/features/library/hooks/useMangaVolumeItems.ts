import {useEffect, useState} from 'react';

import type {
  BookChapter,
  MangaVolumeCompletionScope,
  MangaVolumeItemActions,
  MangaVolumeMutationActions,
} from '../models/types';

interface PendingCompletion {
  bookId: string;
  completed: boolean;
  ids: Set<string>;
}

export function useMangaVolumeItems(bookId: string, volumes: BookChapter[], mutations: MangaVolumeMutationActions) {
  const [pending, setPending] = useState<PendingCompletion | null>(null);

  useEffect(() => {
    if (pending && (pending.bookId !== bookId || volumes.every((volume) =>
      !pending.ids.has(volume.id) || Boolean(volume.isCompleted) === pending.completed))) {
      setPending(null);
    }
  }, [bookId, pending, volumes]);

  async function update(volumeId: string, completed: boolean, scope: MangaVolumeCompletionScope) {
    const end = volumes.findIndex((item) => item.id === volumeId);
    const affected = scope === 'through' ? volumes.slice(0, end + 1) : [volumes[end]];
    const change = {bookId, completed, ids: new Set(affected.map((item) => item.id))};
    setPending(change);
    try {
      const mutate = completed ? mutations.onMarkCompleted : mutations.onClearCompleted;
      await mutate(bookId, volumeId, scope);
    } catch {
      setPending((current) => current === change ? null : current);
    }
  }

  const items = pending?.bookId === bookId
    ? volumes.map((item) => pending.ids.has(item.id) ? {...item, isCompleted: pending.completed} : item)
    : volumes;
  const actions: MangaVolumeItemActions = {
    isPending: mutations.pendingBookIds.has(bookId),
    onClearThrough: (id) => void update(id, false, 'through'),
    onDownload: (id) => mutations.onDownload(bookId, id),
    onMarkThrough: (id) => void update(id, true, 'through'),
    onToggle: (id) => void update(id, !items.find((item) => item.id === id)?.isCompleted, 'volume'),
  };
  return {items, actions};
}
