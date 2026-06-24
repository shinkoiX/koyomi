import {useEffect} from 'react';

interface UseReaderVerticalPageKeysInput {
  onNextPage: () => void;
  onPreviousPage: () => void;
}

export function useReaderVerticalPageKeys({
  onNextPage,
  onPreviousPage,
}: UseReaderVerticalPageKeysInput) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isTypingTarget(event.target)) {
        return;
      }

      if (event.key === 'ArrowLeft' || event.key === 'PageDown' || event.key === ' ') {
        event.preventDefault();
        onNextPage();
        return;
      }

      if (event.key === 'ArrowRight' || event.key === 'PageUp') {
        event.preventDefault();
        onPreviousPage();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  });
}

function isTypingTarget(target: EventTarget | null) {
  return target instanceof HTMLElement &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
}
