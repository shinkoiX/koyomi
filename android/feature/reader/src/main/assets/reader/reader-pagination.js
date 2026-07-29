(() => {
  const atomicInlineSelector = "ruby, sup, sub";
  const blockImageSelector = "img.reader-image-block";
  const graphemeSegmenter = new Intl.Segmenter(undefined, {
    granularity: "grapheme"
  });
  const visualLineOverlapTolerancePx = 0.5;

  function paginate(sourceNodes, measureElement, pageWidth, pageHeight, flow) {
    const queue = createPaginationNodes(sourceNodes, pageWidth, pageHeight);
    queue.forEach(window.KoyomiReaderKinsoku.addLineBreakHints);
    const pages = [];
    let currentNodes = [];

    while (queue.length > 0) {
      const nextNode = queue.shift();

      if (isIllustrationNode(nextNode)) {
        if (isMeasurableIllustrationNode(nextNode)) {
          replaceMeasureChildren(measureElement, currentNodes, [nextNode]);

          if (measureFits(measureElement, pageWidth, pageHeight)) {
            currentNodes.push(nextNode);
            continue;
          }
        }

        if (currentNodes.length > 0) {
          pages.push(currentNodes);
          currentNodes = [];
          queue.unshift(nextNode);
          continue;
        }

        pages.push([nextNode]);
        continue;
      }

      replaceMeasureChildren(measureElement, currentNodes, [nextNode]);

      if (measureFits(measureElement, pageWidth, pageHeight)) {
        currentNodes.push(nextNode);
        continue;
      }

      if (currentNodes.length > 0) {
        const split = splitPageNode(nextNode, currentNodes, {
          flow,
          measureElement,
          pageHeight,
          pageWidth
        });

        if (split.pageNodes.length > 0) {
          pages.push([...currentNodes, ...split.pageNodes]);
          currentNodes = [];
          queue.unshift(...split.restNodes);
          continue;
        }

        pages.push(currentNodes);
        currentNodes = [];
        queue.unshift(nextNode);
        continue;
      }

      const split = splitPageNode(nextNode, [], {
        flow,
        measureElement,
        pageHeight,
        pageWidth
      });
      pages.push(split.pageNodes);
      queue.unshift(...split.restNodes);
    }

    if (currentNodes.length > 0) {
      pages.push(currentNodes);
    }

    return pages.length > 0 ? pages : [[]];
  }

  function createPaginationNodes(sourceNodes, pageWidth, pageHeight) {
    return sourceNodes.flatMap((node) => {
      const clonedNode = node.cloneNode(true);

      if (!isIllustrationNode(clonedNode)) {
        return [clonedNode];
      }

      const imageCount = clonedNode.querySelectorAll(blockImageSelector).length;

      if (imageCount <= 1) {
        stabilizeIllustrationDimensions(clonedNode, pageWidth, pageHeight);
        return [clonedNode];
      }

      return Array.from({length: imageCount}, (_, imageIndex) => {
        const illustration = clonedNode.cloneNode(true);
        const images = [...illustration.querySelectorAll(blockImageSelector)];

        images.forEach((image, index) => {
          if (index !== imageIndex) {
            image.remove();
          }
        });
        illustration.querySelectorAll("br").forEach((lineBreak) => {
          lineBreak.remove();
        });

        if (imageIndex > 0) {
          illustration.querySelectorAll(".reader-anchor-target").forEach((anchor) => {
            anchor.remove();
          });
          illustration.querySelectorAll("[id]").forEach((element) => {
            element.removeAttribute("id");
          });
        }

        stabilizeIllustrationDimensions(illustration, pageWidth, pageHeight);
        return illustration;
      });
    });
  }

  function stabilizeIllustrationDimensions(illustration, pageWidth, pageHeight) {
    const image = illustration.querySelector(blockImageSelector);
    const width = image ? readPositiveNumber(image.getAttribute("width")) : null;
    const height = image ? readPositiveNumber(image.getAttribute("height")) : null;

    if (!image || width === null || height === null) {
      illustration.classList.remove("reader-illustration-measurable");
      return;
    }

    const scale = Math.min(1, pageWidth / width, pageHeight / height);
    const fittedWidth = roundDownLayoutSize(width * scale);
    const fittedHeight = roundDownLayoutSize(height * scale);
    image.style.height = `${fittedHeight}px`;
    image.style.maxHeight = `${fittedHeight}px`;
    image.style.maxWidth = `${fittedWidth}px`;
    image.style.width = `${fittedWidth}px`;
    illustration.classList.add("reader-illustration-measurable");
  }

  function readPositiveNumber(value) {
    return value && /^[1-9]\d*(?:\.\d+)?$/.test(value) ? Number(value) : null;
  }

  function roundDownLayoutSize(value) {
    return Math.floor(value * 1000) / 1000;
  }

  function splitPageNode(node, leadingNodes, measurement) {
    const text = node.textContent || "";

    if (text.length === 0) {
      const pageNodes = [node.cloneNode(true)];

      if (
        leadingNodes.length === 0 ||
        pageNodesFit(measurement, [...leadingNodes, ...pageNodes])
      ) {
        return {pageNodes, restNodes: []};
      }

      return {pageNodes: [], restNodes: [node.cloneNode(true)]};
    }

    const atomicRanges = readAtomicTextRanges(node);
    const safeBreakOffsets = getGraphemeBreakOffsets(text).filter((offset) => (
      atomicRanges.every((range) => offset <= range.start || offset >= range.end)
    ));
    const fittingBreakOffset = findLargestFittingOffset(
      safeBreakOffsets,
      (offset) => pageNodesFit(measurement, [
        ...leadingNodes,
        ...cloneTextRange(node, 0, offset)
      ])
    );
    const visualLineRange = fittingBreakOffset > 0
      ? readVisualLineRange(
          node,
          leadingNodes,
          safeBreakOffsets,
          fittingBreakOffset,
          measurement
        )
      : null;
    const breakOffset = resolveVisualLineBreakOffset({
      fittingBreakOffset,
      hasLeadingNodes: leadingNodes.length > 0,
      safeBreakOffsets,
      visualLineRange
    });

    if (breakOffset === null) {
      return {pageNodes: [], restNodes: [node.cloneNode(true)]};
    }

    return {
      pageNodes: cloneTextRange(node, 0, breakOffset),
      restNodes: cloneTextRange(node, breakOffset, text.length)
    };
  }

  function resolveVisualLineBreakOffset({
    fittingBreakOffset,
    hasLeadingNodes,
    safeBreakOffsets,
    visualLineRange
  }) {
    if (fittingBreakOffset === 0) {
      return hasLeadingNodes ? null : safeBreakOffsets[0] ?? null;
    }
    if (!visualLineRange || fittingBreakOffset >= visualLineRange.end) {
      return fittingBreakOffset;
    }
    if (visualLineRange.start > 0) {
      return visualLineRange.start;
    }
    return hasLeadingNodes ? null : fittingBreakOffset;
  }

  function readVisualLineRange(
    node,
    leadingNodes,
    safeBreakOffsets,
    fittingBreakOffset,
    measurement
  ) {
    const renderedNode = node.cloneNode(true);
    measurement.measureElement.replaceChildren(
      ...leadingNodes.map((leadingNode) => leadingNode.cloneNode(true)),
      renderedNode
    );
    const targetIndex = safeBreakOffsets.indexOf(fittingBreakOffset);

    if (targetIndex < 0) {
      return null;
    }

    const rectCache = new Map();
    const readUnitRect = (index) => {
      if (rectCache.has(index)) {
        return rectCache.get(index);
      }
      const rect = readTextUnitRect(renderedNode, safeBreakOffsets, index);
      rectCache.set(index, rect);
      return rect;
    };
    const targetRect = readUnitRect(targetIndex);

    if (!targetRect) {
      return null;
    }

    let startIndex = targetIndex;
    let endIndex = targetIndex;

    while (startIndex > 0) {
      const previousRect = readUnitRect(startIndex - 1);
      if (
        !previousRect ||
        !rectsShareVisualLine(previousRect, targetRect, measurement.flow)
      ) {
        break;
      }
      startIndex -= 1;
    }

    while (endIndex < safeBreakOffsets.length - 1) {
      const nextRect = readUnitRect(endIndex + 1);
      if (
        !nextRect ||
        !rectsShareVisualLine(nextRect, targetRect, measurement.flow)
      ) {
        break;
      }
      endIndex += 1;
    }

    return {
      end: safeBreakOffsets[endIndex],
      start: startIndex === 0 ? 0 : safeBreakOffsets[startIndex - 1]
    };
  }

  function readTextUnitRect(root, safeBreakOffsets, index) {
    const start = index === 0 ? 0 : safeBreakOffsets[index - 1];
    const end = safeBreakOffsets[index];
    const textLength = root.textContent?.length || 0;
    const range = document.createRange();
    const startPoint = getTextPoint(root, start, textLength);
    const endPoint = getTextPoint(root, end, textLength);
    range.setStart(startPoint.node, startPoint.offset);
    range.setEnd(endPoint.node, endPoint.offset);
    const rects = [...range.getClientRects()].filter((rect) => (
      rect.width > 0 || rect.height > 0
    ));

    if (rects.length === 0) {
      return null;
    }

    return {
      bottom: Math.max(...rects.map((rect) => rect.bottom)),
      left: Math.min(...rects.map((rect) => rect.left)),
      right: Math.max(...rects.map((rect) => rect.right)),
      top: Math.min(...rects.map((rect) => rect.top))
    };
  }

  function rectsShareVisualLine(left, right, flow) {
    const overlap = flow === "vertical"
      ? Math.min(left.right, right.right) - Math.max(left.left, right.left)
      : Math.min(left.bottom, right.bottom) - Math.max(left.top, right.top);
    return overlap > visualLineOverlapTolerancePx;
  }

  function pageNodesFit(measurement, nodes) {
    replaceMeasureChildren(measurement.measureElement, nodes);
    return measureFits(
      measurement.measureElement,
      measurement.pageWidth,
      measurement.pageHeight
    );
  }

  function replaceMeasureChildren(measureElement, ...nodeGroups) {
    measureElement.replaceChildren(
      ...nodeGroups.flatMap((nodes) => (
        nodes.map((node) => node.cloneNode(true))
      ))
    );
  }

  function measureFits(measureElement, pageWidth, pageHeight) {
    return measureElement.scrollWidth <= pageWidth + 1 &&
      measureElement.scrollHeight <= pageHeight + 1;
  }

  function findLargestFittingOffset(offsets, fits) {
    let low = 0;
    let high = offsets.length - 1;
    let best = 0;

    while (low <= high) {
      const middle = Math.floor((low + high) / 2);
      const offset = offsets[middle];

      if (fits(offset)) {
        best = offset;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }

    return best;
  }

  function getGraphemeBreakOffsets(text) {
    return Array.from(
      graphemeSegmenter.segment(text),
      (segment) => segment.index + segment.segment.length
    );
  }

  function readAtomicTextRanges(root) {
    if (root.nodeType !== Node.ELEMENT_NODE) {
      return [];
    }

    const atomicElements = [
      ...(root.matches(atomicInlineSelector) ? [root] : []),
      ...root.querySelectorAll(atomicInlineSelector)
    ];
    const textNodes = readTextNodes(root);

    return atomicElements.flatMap((element) => {
      const elementTextNodes = textNodes.filter(({node}) => element.contains(node));
      const firstTextNode = elementTextNodes[0];
      const lastTextNode = elementTextNodes[elementTextNodes.length - 1];
      return firstTextNode && lastTextNode
        ? [{end: lastTextNode.end, start: firstTextNode.start}]
        : [];
    });
  }

  function readTextNodes(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    let offset = 0;
    let current = walker.nextNode();

    while (current) {
      const start = offset;
      offset += current.textContent?.length || 0;
      textNodes.push({end: offset, node: current, start});
      current = walker.nextNode();
    }

    return textNodes;
  }

  function cloneTextRange(node, start, end) {
    if (start === end) {
      return [];
    }

    const wrapper = document.createElement("div");
    wrapper.appendChild(node.cloneNode(true));
    const range = document.createRange();
    const textLength = wrapper.textContent?.length || 0;
    const startPoint = getTextPoint(wrapper, start, textLength);
    const endPoint = getTextPoint(wrapper, end, textLength);
    range.setStart(startPoint.node, startPoint.offset);
    range.setEnd(endPoint.node, endPoint.offset);
    return [...range.cloneContents().childNodes].map((child) => (
      child.cloneNode(true)
    ));
  }

  function getTextPoint(root, offset, textLength) {
    if (offset <= 0) {
      return {node: root, offset: 0};
    }
    if (offset >= textLength) {
      return {node: root, offset: root.childNodes.length};
    }

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let consumed = 0;
    let current = walker.nextNode();

    while (current) {
      const currentTextLength = current.textContent?.length || 0;

      if (consumed + currentTextLength >= offset) {
        return snapPointAfterAtomicElement(root, {
          node: current,
          offset: offset - consumed
        }, offset);
      }

      consumed += currentTextLength;
      current = walker.nextNode();
    }

    return {node: root, offset: root.childNodes.length};
  }

  function snapPointAfterAtomicElement(root, point, textOffset) {
    let element = point.node.parentElement;
    let matchingElement = null;

    while (element && element !== root) {
      if (element.matches(atomicInlineSelector)) {
        const range = readElementTextRange(root, element);
        if (range?.end === textOffset) {
          matchingElement = element;
        }
      }
      element = element.parentElement;
    }

    if (!matchingElement?.parentNode) {
      return point;
    }

    return {
      node: matchingElement.parentNode,
      offset: [...matchingElement.parentNode.childNodes].indexOf(matchingElement) + 1
    };
  }

  function readElementTextRange(root, target) {
    const textNodes = readTextNodes(root).filter(({node}) => target.contains(node));
    const firstTextNode = textNodes[0];
    const lastTextNode = textNodes[textNodes.length - 1];
    return firstTextNode && lastTextNode
      ? {end: lastTextNode.end, start: firstTextNode.start}
      : null;
  }

  function isIllustrationNode(node) {
    return node.nodeType === Node.ELEMENT_NODE &&
      node.classList.contains("reader-illustration-block");
  }

  function isMeasurableIllustrationNode(node) {
    return isIllustrationNode(node) &&
      node.classList.contains("reader-illustration-measurable");
  }

  window.KoyomiReaderPagination = {paginate};
})();
