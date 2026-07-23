const contextMenuMargin = 12;

export function clampReaderSelectionMenuPosition(
  position: number,
  menuSize: number,
  viewportSize: number,
) {
  return Math.min(
    Math.max(position, contextMenuMargin),
    Math.max(contextMenuMargin, viewportSize - menuSize - contextMenuMargin),
  );
}

export function getReaderSelectionMenuWidth(
  actionCount: number,
  buttonWidth: number,
  viewportWidth: number,
) {
  if (actionCount <= 0) {
    return Math.min(296, viewportWidth - contextMenuMargin * 2);
  }

  const contentWidth = Math.max(
    128,
    actionCount * buttonWidth + 18,
  );

  return Math.min(contentWidth, viewportWidth - contextMenuMargin * 2);
}
