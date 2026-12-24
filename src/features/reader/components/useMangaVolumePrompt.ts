import {useState} from 'react';

import type {MangaReaderPayload} from '@/features/library/models/types';
import {messages} from '@/i18n';
import type {ReaderChapterTurnDirection} from './readerPageDom';

type Transition = (open: () => void) => void;
export type RequestVolume = (direction: ReaderChapterTurnDirection, transition?: Transition) => void;

interface VolumePrompt {
  direction: ReaderChapterTurnDirection;
  sourceId: string;
  targetId: string;
  transition?: Transition;
}

export function useMangaVolumePrompt(
  reader: MangaReaderPayload | null,
  onNext: () => void,
  onPrevious: () => void,
) {
  const [pending, setPending] = useState<VolumePrompt | null>(null);
  const sourceId = reader?.selectedVolumeId;
  const index = reader?.volumes.findIndex((volume) => volume.id === sourceId) ?? -1;
  const adjacent = (direction: ReaderChapterTurnDirection) =>
    reader?.volumes[index + (direction === 'next' ? 1 : -1)];

  const request: RequestVolume = (direction, transition) => {
    const target = adjacent(direction);
    if (target && sourceId) setPending({direction, sourceId, targetId: target.id, transition});
  };

  const target = pending && adjacent(pending.direction);
  if (!pending || !reader || pending.sourceId !== sourceId || target?.id !== pending.targetId) {
    return {request, dialog: null};
  }

  const next = pending.direction === 'next';
  const number = target.volume?.number;
  const detail = number == null ? target.title
    : [messages.book.volumeNumber(number), target.volume?.subtitle].filter(Boolean).join(' · ');
  const dismiss = () => setPending(null);
  return {
    request,
    dialog: {
      question: next ? messages.reader.confirmNextVolume : messages.reader.confirmPreviousVolume,
      title: reader.title,
      detail,
      label: next ? messages.reader.nextVolume : messages.reader.previousVolume,
      dismiss,
      confirm: () => {
        dismiss();
        const open = next ? onNext : onPrevious;
        if (pending.transition) pending.transition(open);
        else open();
      },
    },
  };
}
