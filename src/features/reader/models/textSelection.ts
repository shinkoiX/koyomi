export function hasActiveReaderTextSelection(readerElement: HTMLElement | null) {
  const selection = document.getSelection();
  const readerContentElement = readerElement?.querySelector('.reader-content');

  if (!selection || !readerContentElement || selection.rangeCount === 0 || selection.isCollapsed) {
    return false;
  }

  const selectedText = selection.toString().trim();

  if (!selectedText) {
    return false;
  }

  const range = selection.getRangeAt(0);
  return isNodeInsideElement(selection.anchorNode, readerContentElement)
    && isNodeInsideElement(selection.focusNode, readerContentElement)
    && isNodeInsideElement(range.commonAncestorContainer, readerContentElement);
}

function isNodeInsideElement(node: Node | null, element: Element) {
  if (!node) {
    return false;
  }

  return element.contains(node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement);
}
