export function hasActiveReaderTextSelection(readerElement: HTMLElement | null) {
  return getActiveReaderTextSelection(readerElement) !== null;
}

export function getActiveReaderTextSelection(readerElement: HTMLElement | null) {
  const selection = document.getSelection();

  if (!selection || !readerElement || selection.rangeCount === 0 || selection.isCollapsed) {
    return null;
  }

  const selectedText = selection.toString().trim();

  if (!selectedText) {
    return null;
  }

  const range = selection.getRangeAt(0);
  const isInsideReaderContent = isNodeInsideReaderContent(selection.anchorNode, readerElement)
    && isNodeInsideReaderContent(selection.focusNode, readerElement)
    && isNodeInsideElement(range.commonAncestorContainer, readerElement);

  if (!isInsideReaderContent) {
    return null;
  }

  const rect = getReaderSelectionRect(selection, range);

  return rect
    ? {
      rect,
      text: selectedText,
    }
    : null;
}

function isNodeInsideReaderContent(node: Node | null, readerElement: Element) {
  const element = node?.nodeType === Node.ELEMENT_NODE ? node as Element : node?.parentElement;
  const readerContentElement = element?.closest('.reader-content');
  return readerContentElement !== null && readerContentElement !== undefined
    && readerElement.contains(readerContentElement);
}

function isNodeInsideElement(node: Node | null, element: Element) {
  if (!node) {
    return false;
  }

  return element.contains(node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement);
}

function getReaderSelectionRect(selection: Selection, range: Range) {
  const focusRect = getReaderSelectionFocusRect(selection);

  if (focusRect) {
    return focusRect;
  }

  const rects = Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);

  if (rects.length > 0) {
    return rects.reduce((combinedRect, rect) => {
      const left = Math.min(combinedRect.left, rect.left);
      const right = Math.max(combinedRect.right, rect.right);
      const top = Math.min(combinedRect.top, rect.top);
      const bottom = Math.max(combinedRect.bottom, rect.bottom);

      return {
        bottom,
        left,
        right,
        top,
        width: right - left,
      };
    }, {
      bottom: rects[0].bottom,
      left: rects[0].left,
      right: rects[0].right,
      top: rects[0].top,
      width: rects[0].width,
    });
  }

  const boundingRect = range.getBoundingClientRect();

  if (boundingRect.width === 0 || boundingRect.height === 0) {
    return null;
  }

  return {
    bottom: boundingRect.bottom,
    left: boundingRect.left,
    right: boundingRect.right,
    top: boundingRect.top,
    width: boundingRect.width,
  };
}

function getReaderSelectionFocusRect(selection: Selection) {
  if (!selection.focusNode) {
    return null;
  }

  const focusRange = document.createRange();
  focusRange.setStart(selection.focusNode, selection.focusOffset);
  focusRange.collapse(true);
  const focusRects = Array.from(focusRange.getClientRects()).filter((rect) => rect.height > 0);
  const focusRect = focusRects.at(-1) ?? focusRange.getBoundingClientRect();

  if (focusRect.height === 0) {
    return null;
  }

  return {
    bottom: focusRect.bottom,
    left: focusRect.left,
    right: focusRect.right,
    top: focusRect.top,
    width: focusRect.width,
  };
}
