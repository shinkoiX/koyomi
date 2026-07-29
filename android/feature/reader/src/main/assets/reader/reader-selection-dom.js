(() => {
  const selectableBlockSelector = [
    ".reader-paragraph",
    ".reader-chapter-heading",
    ".reader-section-heading"
  ].join(",");
  const wordSegmenter = new Intl.Segmenter(undefined, { granularity: "word" });
  const graphemeSegmenter = new Intl.Segmenter(undefined, {
    granularity: "grapheme"
  });

  function pointElement(point) {
    if (!point) return null;
    return point.node.nodeType === Node.ELEMENT_NODE
      ? point.node
      : point.node.parentElement;
  }

  function comparePoints(left, right) {
    if (left.node === right.node) {
      return Math.sign(left.offset - right.offset);
    }
    const leftRange = document.createRange();
    const rightRange = document.createRange();
    leftRange.setStart(left.node, left.offset);
    leftRange.collapse(true);
    rightRange.setStart(right.node, right.offset);
    rightRange.collapse(true);
    return leftRange.compareBoundaryPoints(Range.START_TO_START, rightRange);
  }

  function orderedRange(anchor, focus) {
    const isForward = comparePoints(anchor, focus) <= 0;
    const start = isForward ? anchor : focus;
    const end = isForward ? focus : anchor;
    const range = document.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);
    return { end, isForward, range, start };
  }

  function caretPoint(root, x, y) {
    return textGeometryCaretPoint(root, x, y) ?? browserCaretPoint(root, x, y);
  }

  function browserCaretPoint(root, x, y) {
    const position = document.caretPositionFromPoint?.(x, y);
    const webkitRange = document.caretRangeFromPoint?.(x, y);
    const point = position
      ? { node: position.offsetNode, offset: position.offset }
      : webkitRange
        ? {
            node: webkitRange.startContainer,
            offset: webkitRange.startOffset
          }
        : null;
    const element = pointElement(point);
    return point && element && root.contains(element) ? point : null;
  }

  function textGeometryCaretPoint(root, x, y) {
    const block = selectableBlockAtPoint(root, x, y);
    if (!block) return null;
    const style = getComputedStyle(block);
    const isVertical = style.writingMode.startsWith("vertical");
    const isRightToLeft = style.direction === "rtl";
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    let closest = null;
    let node = walker.nextNode();

    while (node) {
      for (const segment of graphemeSegmenter.segment(node.data)) {
        const range = document.createRange();
        const start = segment.index;
        const end = start + segment.segment.length;
        range.setStart(node, start);
        range.setEnd(node, end);
        for (const rect of range.getClientRects()) {
          if (rect.width <= 0 && rect.height <= 0) continue;
          const distance = pointToRectDistanceSquared(x, y, rect);
          if (!closest || distance < closest.distance) {
            const isAfter = isVertical
              ? y >= (rect.top + rect.bottom) / 2
              : isRightToLeft
                ? x < (rect.left + rect.right) / 2
                : x >= (rect.left + rect.right) / 2;
            closest = {
              distance,
              point: { node, offset: isAfter ? end : start }
            };
          }
        }
      }
      node = walker.nextNode();
    }
    return closest?.point ?? null;
  }

  function selectableBlockAtPoint(root, x, y) {
    for (const element of document.elementsFromPoint(x, y)) {
      const block = element.closest(selectableBlockSelector);
      if (block && root.contains(block)) return block;
    }
    return null;
  }

  function pointToRectDistanceSquared(x, y, rect) {
    const deltaX = x < rect.left
      ? rect.left - x
      : x > rect.right
        ? x - rect.right
        : 0;
    const deltaY = y < rect.top
      ? rect.top - y
      : y > rect.bottom
        ? y - rect.bottom
        : 0;
    return deltaX * deltaX + deltaY * deltaY;
  }

  function wordSelectionAtPoint(root, x, y) {
    const point = caretPoint(root, x, y);
    const block = pointElement(point)?.closest(selectableBlockSelector);
    if (!point || !block || !root.contains(block)) return null;
    const text = block.textContent ?? "";
    if (!text.trim()) return null;
    const caretOffset = blockTextOffset(block, point);
    const textRange = selectionTextRange(text, caretOffset);
    return textRange
      ? {
          anchor: blockDomPoint(block, textRange.start),
          focus: blockDomPoint(block, textRange.end)
        }
      : null;
  }

  function selectionTextRange(text, caretOffset) {
    const lookup = Math.min(
      Math.max(caretOffset, 0),
      Math.max(text.length - 1, 0)
    );
    const word = Array.from(wordSegmenter.segment(text)).find((segment) =>
      segment.index <= lookup &&
      lookup < segment.index + segment.segment.length &&
      segment.isWordLike
    );
    if (word) {
      return {
        start: word.index,
        end: word.index + word.segment.length
      };
    }
    const grapheme = Array.from(graphemeSegmenter.segment(text)).find(
      (segment) =>
        segment.index <= lookup &&
        lookup < segment.index + segment.segment.length
    );
    return grapheme
      ? {
          start: grapheme.index,
          end: grapheme.index + grapheme.segment.length
        }
      : null;
  }

  function blockTextOffset(block, point) {
    const range = document.createRange();
    range.selectNodeContents(block);
    range.setEnd(point.node, point.offset);
    return range.toString().length;
  }

  function blockDomPoint(block, textOffset) {
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    let consumed = 0;
    let node = walker.nextNode();
    while (node) {
      const length = node.textContent?.length ?? 0;
      if (consumed + length >= textOffset) {
        return { node, offset: textOffset - consumed };
      }
      consumed += length;
      node = walker.nextNode();
    }
    return { node: block, offset: block.childNodes.length };
  }

  function selectionGeometry(anchor, focus) {
    const ordered = orderedRange(anchor, focus);
    const rects = selectionRects(ordered.range);
    if (rects.length === 0) return null;
    const startRect = rects[0];
    const endRect = rects.at(-1);
    const startHandle = handlePoint(ordered.start, startRect, "start");
    const endHandle = handlePoint(ordered.end, endRect, "end");
    return {
      anchorHandle: ordered.isForward ? startHandle : endHandle,
      focusHandle: ordered.isForward ? endHandle : startHandle,
      focusRect: ordered.isForward ? endRect : startRect,
      highlightRects: rects,
      range: ordered.range
    };
  }

  function selectionRects(range) {
    return selectionTextNodes(range).flatMap((node) => {
      const start = node === range.startContainer ? range.startOffset : 0;
      const end = node === range.endContainer ? range.endOffset : node.length;
      if (start >= end || !node.data.slice(start, end).trim()) return [];
      const textRange = document.createRange();
      textRange.setStart(node, start);
      textRange.setEnd(node, end);
      return Array.from(textRange.getClientRects())
        .filter((rect) => rect.width > 0 && rect.height > 0)
        .map(rectRecord);
    });
  }

  function selectionTextNodes(range) {
    const root = range.commonAncestorContainer;
    if (root.nodeType === Node.TEXT_NODE) return [root];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let node = walker.nextNode();
    while (node) {
      if (range.intersectsNode(node)) nodes.push(node);
      node = walker.nextNode();
    }
    return nodes;
  }

  function handlePoint(point, fallback, boundary) {
    const rect = domPointRect(point);
    const element = pointElement(point);
    const content = element?.closest(".reader-content") ?? element;
    const isVertical =
      content && getComputedStyle(content).writingMode.startsWith("vertical");
    if (rect && (rect.width > 0 || rect.height > 0)) {
      return isVertical
        ? { x: rect.left, y: rect.top }
        : { x: rect.left, y: rect.bottom };
    }
    if (isVertical) {
      return boundary === "start"
        ? { x: fallback.right, y: fallback.top }
        : { x: fallback.left, y: fallback.bottom };
    }
    return boundary === "start"
      ? { x: fallback.left, y: fallback.bottom }
      : { x: fallback.right, y: fallback.bottom };
  }

  function domPointRect(point) {
    const range = document.createRange();
    range.setStart(point.node, point.offset);
    range.collapse(true);
    const rect = Array.from(range.getClientRects()).find(
      (candidate) => candidate.width > 0 || candidate.height > 0
    ) ?? range.getBoundingClientRect();
    return rect.width > 0 || rect.height > 0 ? rect : null;
  }

  function lastTextCharacterPoint(element) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let result = null;
    let node = walker.nextNode();
    while (node) {
      for (let offset = node.data.length - 1; offset >= 0; offset -= 1) {
        if (!/\s/u.test(node.data[offset] ?? "")) {
          result = { node, offset };
          break;
        }
      }
      node = walker.nextNode();
    }
    return result;
  }

  function rectRecord(rect) {
    return {
      bottom: rect.bottom,
      height: rect.height,
      left: rect.left,
      right: rect.right,
      top: rect.top,
      width: rect.width
    };
  }

  window.KoyomiReaderSelectionDom = {
    caretPoint,
    comparePoints,
    lastTextCharacterPoint,
    orderedRange,
    pointElement,
    selectionGeometry,
    wordSelectionAtPoint
  };
})();
