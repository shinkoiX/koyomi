import type {SelectableBook} from '@/features/library/models/types';

export function getInitialChapterId(state: unknown) {
  if (
    typeof state === 'object' &&
    state !== null &&
    'initialChapterId' in state &&
    typeof state.initialChapterId === 'string' &&
    state.initialChapterId
  ) {
    return state.initialChapterId;
  }

  return null;
}

export function getRestoreProgress(state: unknown) {
  return (
    typeof state === 'object' &&
    state !== null &&
    'restoreProgress' in state &&
    state.restoreProgress === true
  );
}

export function getCloseTarget(state: unknown) {
  if (
    typeof state === 'object' &&
    state !== null &&
    'closeTo' in state &&
    typeof state.closeTo === 'string' &&
    state.closeTo
  ) {
    return state.closeTo;
  }

  return null;
}

export function hasReadingProgress(book: SelectableBook) {
  return 'progress' in book && typeof book.progress === 'number' && book.progress > 0;
}

export function getRouteErrorMessage(error: unknown, fallbackMessage: string) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallbackMessage;
}
