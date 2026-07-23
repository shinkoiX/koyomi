import type {ReaderDomPoint} from '@/features/reader/models/readerSelectionTypes';

export function getReaderTouchPointerDistance(
  pointer: {x: number; y: number},
  event: PointerEvent,
) {
  return Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y);
}

export function getReaderTouchSelectionContainer(point: ReaderDomPoint) {
  const pointElement = point.node.nodeType === Node.ELEMENT_NODE
    ? point.node as Element
    : point.node.parentElement;

  return pointElement?.closest<HTMLElement>('.reader-content-container') as HTMLElement;
}

export function releaseReaderTouchPointer(
  element: HTMLElement | null,
  pointerId: number,
) {
  if (element?.hasPointerCapture(pointerId)) {
    element.releasePointerCapture(pointerId);
  }
}

export function setReaderSelectionInput(
  readerElement: HTMLElement | null,
  input: 'mouse' | 'touch',
) {
  if (readerElement) {
    readerElement.dataset.readerSelectionInput = input;
  }
}

export function setReaderTouchPointer(
  element: HTMLElement,
  pointerId: number,
) {
  if (!element.hasPointerCapture(pointerId)) {
    element.setPointerCapture(pointerId);
  }
}

export function setTouchSelectionActive(
  readerElement: HTMLElement | null,
  isActive: boolean,
) {
  if (readerElement) {
    readerElement.dataset.readerTouchSelectionActive = String(isActive);
  }
}
