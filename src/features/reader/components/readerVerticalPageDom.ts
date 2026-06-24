import type {PointerEvent} from 'react';

export function clampVerticalPageOffset(offset: number) {
  const pageWidth = window.innerWidth;
  return Math.max(-pageWidth, Math.min(pageWidth, offset));
}

export function pageHtmlContainsElementId(pageHtml: string, id: string) {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = pageHtml;
  return Array.from(wrapper.querySelectorAll<HTMLElement>('[id]'))
    .some((element) => element.id === id);
}

export function releaseVerticalPagePointer(event: PointerEvent<HTMLDivElement>) {
  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
    event.currentTarget.releasePointerCapture(event.pointerId);
  }
}
