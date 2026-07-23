import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';

const readerSelectionForwardOffsetDataKey = 'readerSelectionForwardOffset';

export function getReaderCrossPageTrackMaximumOffset(
  flow: ReaderPageFlow,
  trackElement: HTMLElement,
) {
  return flow === 'horizontal'
    ? trackElement.scrollHeight - trackElement.clientHeight
    : trackElement.scrollWidth - trackElement.clientWidth;
}

export function getReaderCrossPageTrackPageExtent(
  flow: ReaderPageFlow,
  trackElement: HTMLElement,
) {
  return flow === 'horizontal'
    ? trackElement.clientHeight
    : trackElement.clientWidth;
}

export function setReaderCrossPageTrackForwardOffset(
  flow: ReaderPageFlow,
  trackElement: HTMLElement,
  offset: number,
) {
  const maximumOffset = getReaderCrossPageTrackMaximumOffset(flow, trackElement);
  const nextOffset = Math.min(Math.max(offset, 0), maximumOffset);

  if (flow === 'horizontal') {
    trackElement.scrollTop = nextOffset;
  } else {
    trackElement.scrollLeft = -nextOffset;
  }

  trackElement.dataset[readerSelectionForwardOffsetDataKey] = String(nextOffset);
  return nextOffset;
}

export function restoreReaderCrossPageTrackForwardOffset(
  flow: ReaderPageFlow,
  trackElement: HTMLElement,
) {
  return setReaderCrossPageTrackForwardOffset(
    flow,
    trackElement,
    Number(trackElement.dataset[readerSelectionForwardOffsetDataKey] ?? 0),
  );
}

export function resetReaderCrossPageTrackForwardOffset(
  trackElement: HTMLElement,
) {
  delete trackElement.dataset[readerSelectionForwardOffsetDataKey];
}
