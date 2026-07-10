import {useEffect} from 'react';

import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';

interface UseReaderPageKeysInput {
  isEnabled?: boolean;
  flow: ReaderPageFlow;
  onNextPage: () => void;
  onPreviousPage: () => void;
}

export function useReaderPageKeys({
  isEnabled = true,
  flow,
  onNextPage,
  onPreviousPage,
}: UseReaderPageKeysInput) {
  useEffect(() => {
    if (!isEnabled) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isTypingTarget(event.target)) {
        return;
      }

      if (isNextPageKey(flow, event.key)) {
        event.preventDefault();
        onNextPage();
        return;
      }

      if (isPreviousPageKey(flow, event.key)) {
        event.preventDefault();
        onPreviousPage();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [flow, isEnabled, onNextPage, onPreviousPage]);
}

function isNextPageKey(flow: ReaderPageFlow, key: string) {
  return key === 'PageDown' ||
    key === ' ' ||
    (flow === 'horizontal' ? key === 'ArrowRight' : key === 'ArrowLeft');
}

function isPreviousPageKey(flow: ReaderPageFlow, key: string) {
  return key === 'PageUp' ||
    (flow === 'horizontal' ? key === 'ArrowLeft' : key === 'ArrowRight');
}

function isTypingTarget(target: EventTarget | null) {
  return target instanceof HTMLElement &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
}
