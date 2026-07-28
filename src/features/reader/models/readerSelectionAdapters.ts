import {
  createReaderSelectionRange,
  getReaderCaretPoint,
  getReaderTouchCaretPoint,
} from './readerDomSelection';
import type {
  ReaderDomPoint,
  ReaderSelectionAdapter,
} from './readerSelectionTypes';

export const nativeReaderSelectionAdapter: ReaderSelectionAdapter = {
  clear() {
    document.getSelection()?.removeAllRanges();
  },
  extendFocusAtPoint(readerElement, x, y) {
    const selection = document.getSelection();
    const caretPoint = getReaderCaretPoint(readerElement, x, y);

    if (!selection || selection.rangeCount === 0 || selection.isCollapsed || !caretPoint) {
      return false;
    }

    selection.extend(caretPoint.node, caretPoint.offset);
    return true;
  },
  getAnchorPoint() {
    const selection = document.getSelection();
    return selection?.anchorNode
      ? {node: selection.anchorNode, offset: selection.anchorOffset}
      : null;
  },
  getFocusPoint() {
    const selection = document.getSelection();
    return selection?.focusNode
      ? {node: selection.focusNode, offset: selection.focusOffset}
      : null;
  },
  getRange() {
    const selection = document.getSelection();
    return selection && selection.rangeCount > 0
      ? selection.getRangeAt(0)
      : null;
  },
  getText() {
    return document.getSelection()?.toString() ?? '';
  },
  isActive() {
    const selection = document.getSelection();
    return Boolean(
      selection
      && selection.rangeCount > 0
      && !selection.isCollapsed
      && selection.toString().trim(),
    );
  },
  source: 'native-mouse',
};

export function getActiveReaderSelectionAdapter(
  touchAdapter: ReaderSelectionAdapter,
) {
  if (touchAdapter.isActive()) {
    return touchAdapter;
  }

  return nativeReaderSelectionAdapter.isActive()
    ? nativeReaderSelectionAdapter
    : null;
}

export function createTouchReaderSelectionAdapter(input: {
  clear: () => void;
  getAnchorPoint: () => ReaderDomPoint | null;
  getFocusPoint: () => ReaderDomPoint | null;
  publishFocus: (point: ReaderDomPoint) => void;
}): ReaderSelectionAdapter {
  return {
    clear: input.clear,
    extendFocusAtPoint(readerElement, x, y) {
      const caretPoint = getReaderTouchCaretPoint(readerElement, x, y);

      if (!caretPoint || !input.getAnchorPoint()) {
        return false;
      }

      input.publishFocus(caretPoint);
      return true;
    },
    getAnchorPoint: input.getAnchorPoint,
    getFocusPoint: input.getFocusPoint,
    getRange() {
      const anchor = input.getAnchorPoint();
      const focus = input.getFocusPoint();
      return anchor && focus
        ? createReaderSelectionRange(anchor, focus)
        : null;
    },
    getText() {
      const anchor = input.getAnchorPoint();
      const focus = input.getFocusPoint();
      return anchor && focus
        ? createReaderSelectionRange(anchor, focus).toString()
        : '';
    },
    isActive() {
      const anchor = input.getAnchorPoint();
      const focus = input.getFocusPoint();
      return Boolean(
        anchor
        && focus
        && createReaderSelectionRange(anchor, focus).toString().trim(),
      );
    },
    source: 'custom-touch',
  };
}
