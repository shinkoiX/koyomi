import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';
import type {ReaderPageDirection} from './useReaderPageSlide';
import type {ReaderPageTurnPointerZone} from './readerPageTurnPointer';

export function getReaderPageDatasetKeys(flow: ReaderPageFlow) {
  const prefix = flow === 'horizontal' ? 'readerHorizontal' : 'readerVertical';
  const eventPrefix = flow === 'horizontal' ? 'reader-horizontal' : 'reader-vertical';

  return {
    fragmentEvent: `${eventPrefix}-page-fragment`,
    layoutKey: `${prefix}PageLayoutKey`,
    pageCount: `${prefix}PageCount`,
    pageIndex: `${prefix}PageIndex`,
    restoreAppliedEvent: `${eventPrefix}-page-restored`,
    restoreEvent: `${eventPrefix}-page-restore`,
    restorePageCount: `${prefix}RestorePageCount`,
    restorePageIndex: `${prefix}RestorePageIndex`,
    restorePageLayoutKey: `${prefix}RestorePageLayoutKey`,
    restoreProgress: `${prefix}RestoreProgress`,
    targetFragment: `${prefix}TargetFragment`,
  };
}

export function getReaderPageDirectionFromDelta(flow: ReaderPageFlow, deltaX: number): ReaderPageDirection {
  return flow === 'horizontal'
    ? deltaX < 0 ? 1 : -1
    : deltaX > 0 ? 1 : -1;
}

export function getReaderPageDirectionFromPointerZone(
  flow: ReaderPageFlow,
  pointerZone: Exclude<ReaderPageTurnPointerZone, 'center'>,
): ReaderPageDirection {
  return flow === 'horizontal'
    ? pointerZone === 'right' ? 1 : -1
    : pointerZone === 'left' ? 1 : -1;
}
