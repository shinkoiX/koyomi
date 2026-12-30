import type {ReaderSelectionTranslationRequest} from '@/features/library/models/types';

export type ReaderTranslationTaskStatus = 'streaming' | 'ready' | 'error' | 'notice';

export type ReaderTranslationTaskSourceKind = 'text' | 'mangaImage' | 'notice';

export interface ReaderTranslationOriginPoint {
  x: number;
  y: number;
}

export interface ReaderTranslationFlight {
  fromX: number;
  fromY: number;
  id: string;
  taskId: string;
}

export interface ReaderTranslationTask {
  createdAt: number;
  elapsedMs: number | null;
  errorMessage: string | null;
  id: string;
  label: string;
  model: string;
  request: ReaderSelectionTranslationRequest | null;
  sourceKind: ReaderTranslationTaskSourceKind;
  startedAt: number | null;
  status: ReaderTranslationTaskStatus;
  targetKey: string;
  text: string;
  thinkingText: string;
}

export interface ReaderTranslationStatusLabels {
  failedShort: string;
  readyShort: string;
  thinkingLoading: string;
  translatingLoading: string;
}

export interface ReaderTranslationLabelFormatters {
  fallbackTitle: string;
  pageLabel: (pageNumber: number) => string;
}

export const maxReaderTranslationTasks = 8;

const maxTextSnippetLength = 22;

export function buildReaderTranslationTargetKey(input: ReaderSelectionTranslationRequest) {
  if (input.mangaImage) {
    const {
      doublePageIncludesCover,
      pageIndex,
      pageLayout,
      pageTurnDirection,
      volumeId,
    } = input.mangaImage;

    return [
      'manga',
      input.bookId ?? '',
      volumeId,
      pageIndex,
      pageLayout,
      pageTurnDirection,
      doublePageIncludesCover ? 'cover' : 'nocover',
    ].join(':');
  }

  return `text:${input.bookId ?? ''}:${normalizeWhitespace(input.selectedText)}`;
}

export function formatReaderTranslationTaskLabel(
  input: ReaderSelectionTranslationRequest,
  formatters: ReaderTranslationLabelFormatters,
) {
  if (input.mangaImage) {
    return formatters.pageLabel(input.mangaImage.pageIndex + 1);
  }

  const normalized = normalizeWhitespace(input.selectedText);

  if (!normalized) {
    return formatters.fallbackTitle;
  }

  return truncateText(normalized, maxTextSnippetLength);
}

export function formatReaderTranslationElapsed(elapsedMs: number) {
  const safeMs = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  return `${(safeMs / 1_000).toFixed(1)}s`;
}

export function getReaderTranslationLiveElapsedMs(
  task: Pick<ReaderTranslationTask, 'elapsedMs' | 'startedAt' | 'status'>,
  nowMs: number,
) {
  if (task.status === 'streaming' && task.startedAt !== null) {
    return Math.max(0, nowMs - task.startedAt);
  }

  return task.elapsedMs;
}

export function formatReaderTranslationTaskStatus(
  task: Pick<ReaderTranslationTask, 'elapsedMs' | 'startedAt' | 'status' | 'text' | 'thinkingText'>,
  nowMs: number,
  labels: ReaderTranslationStatusLabels,
) {
  if (task.status === 'notice') {
    return '';
  }

  if (task.status === 'error') {
    return labels.failedShort;
  }

  const elapsedMs = getReaderTranslationLiveElapsedMs(task, nowMs);
  const formattedElapsed = elapsedMs !== null ? formatReaderTranslationElapsed(elapsedMs) : null;

  if (task.status === 'streaming') {
    const stageLabel = task.thinkingText.length > 0 && task.text.length === 0
      ? labels.thinkingLoading
      : labels.translatingLoading;

    return formattedElapsed ? `${stageLabel} · ${formattedElapsed}` : stageLabel;
  }

  return formattedElapsed ? `${labels.readyShort} · ${formattedElapsed}` : labels.readyShort;
}

export function formatReaderTranslationBookmarkMeta(
  task: Pick<ReaderTranslationTask, 'elapsedMs' | 'startedAt' | 'status'>,
  nowMs: number,
  failedShortLabel: string,
) {
  if (task.status === 'notice') {
    return '';
  }

  if (task.status === 'error') {
    return failedShortLabel;
  }

  const elapsedMs = getReaderTranslationLiveElapsedMs(task, nowMs);
  return elapsedMs !== null ? formatReaderTranslationElapsed(elapsedMs) : '';
}

export function shouldRemoveTranslationTaskOnDialogClose(
  task: Pick<ReaderTranslationTask, 'status'>,
) {
  return task.status !== 'streaming';
}

export function clampReaderTranslationRailTop(
  desiredTop: number,
  railHeight: number,
  viewportHeight: number,
  minTop = 12,
  bottomMargin = 20,
) {
  const safeMinTop = Math.max(0, minTop);
  const maxTop = Math.max(safeMinTop, viewportHeight - Math.max(0, railHeight) - Math.max(0, bottomMargin));

  if (!Number.isFinite(desiredTop)) {
    return safeMinTop;
  }

  return Math.min(maxTop, Math.max(safeMinTop, Math.round(desiredTop)));
}

export function trimReaderTranslationTasks(
  tasks: ReaderTranslationTask[],
  maxTasks = maxReaderTranslationTasks,
  protectedTaskId: string | null = null,
) {
  if (tasks.length <= maxTasks) {
    return {evictedIds: [] as string[], tasks};
  }

  const keptTasks = [...tasks];
  const evictedIds: string[] = [];

  while (keptTasks.length > maxTasks) {
    const removableIndex = findOldestRemovableTaskIndex(keptTasks, protectedTaskId);

    if (removableIndex < 0) {
      break;
    }

    const [removed] = keptTasks.splice(removableIndex, 1);
    evictedIds.push(removed.id);
  }

  return {evictedIds, tasks: keptTasks};
}

function findOldestRemovableTaskIndex(
  tasks: ReaderTranslationTask[],
  protectedTaskId: string | null,
) {
  for (let index = 0; index < tasks.length; index += 1) {
    const task = tasks[index];

    if (task.id !== protectedTaskId && task.status !== 'streaming') {
      return index;
    }
  }

  return -1;
}

function normalizeWhitespace(value: string) {
  return value.replace(/\s+/g, ' ').trim();
}

function truncateText(value: string, maxLength: number) {
  const characters = Array.from(value);

  if (characters.length <= maxLength) {
    return value;
  }

  return `${characters.slice(0, maxLength).join('')}…`;
}
