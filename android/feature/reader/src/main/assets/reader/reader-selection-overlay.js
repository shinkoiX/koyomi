(() => {
  function create() {
    const element = document.createElement("div");
    element.id = "reader-selection-overlay";
    element.dataset.readerSelectionUi = "true";
    element.hidden = true;
    const highlights = document.createElement("div");
    highlights.className = "reader-selection-highlights";
    const anchorHandle = createHandle("anchor");
    const focusHandle = createHandle("focus");
    element.append(highlights, anchorHandle, focusHandle);

    function render(geometry, handlesDisabled) {
      highlights.replaceChildren(
        ...geometry.highlightRects.map((rect) => {
          const highlight = document.createElement("span");
          highlight.className = "reader-touch-selection-highlight";
          setRectStyle(highlight, rect);
          return highlight;
        })
      );
      setHandlePosition(anchorHandle, geometry.anchorHandle);
      setHandlePosition(focusHandle, geometry.focusHandle);
      anchorHandle.disabled = handlesDisabled;
      focusHandle.disabled = handlesDisabled;
      element.hidden = false;
    }

    function clear() {
      element.hidden = true;
      highlights.replaceChildren();
    }

    return { anchorHandle, clear, element, focusHandle, render };
  }

  function createHandle(kind) {
    const handle = document.createElement("button");
    handle.className = "reader-touch-selection-handle";
    handle.dataset.readerSelectionHandle = kind;
    handle.dataset.readerSelectionUi = "true";
    handle.setAttribute("aria-label", `${kind} selection handle`);
    handle.type = "button";
    const stem = document.createElement("span");
    stem.className = "reader-touch-selection-handle-stem";
    const dot = document.createElement("span");
    dot.className = "reader-touch-selection-handle-dot";
    handle.append(stem, dot);
    return handle;
  }

  function setRectStyle(element, rect) {
    element.style.height = `${rect.height}px`;
    element.style.left = `${rect.left}px`;
    element.style.top = `${rect.top}px`;
    element.style.width = `${rect.width}px`;
  }

  function setHandlePosition(handle, point) {
    handle.style.left = `${point.x}px`;
    handle.style.top = `${point.y}px`;
  }

  window.KoyomiReaderSelectionOverlay = { create };
})();
