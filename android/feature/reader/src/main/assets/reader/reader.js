(() => {
  const viewport = document.getElementById("viewport");
  const publication = document.getElementById("publication");
  const chapterTitle = document.getElementById("chapter-title");
  const chapterBody = document.getElementById("chapter-body");
  const emptyChapter = document.getElementById("empty-chapter");
  let currentPage = 0;
  let pageCount = 1;
  let paragraphCount = 0;
  let publicationKey = "";
  let currentChapterId = "";
  let lastSelectionMessage = "";
  let pendingMeasure = 0;
  let pendingRestore = null;
  let pendingFragment = null;
  let layoutStartedAt = performance.now();
  let layoutDuration = 0;
  let isLayoutPending = true;

  function send(message) {
    if (window.KoyomiBridge && typeof window.KoyomiBridge.postMessage === "function") {
      window.KoyomiBridge.postMessage(message);
    }
  }

  function setPublication(
    key,
    selectedChapterId,
    title,
    paragraphs,
    restorePosition,
    targetFragment
  ) {
    publicationKey = key;
    currentChapterId = selectedChapterId;
    chapterTitle.textContent = title;
    chapterBody.replaceChildren();

    paragraphs.forEach((html, index) => {
      chapterBody.appendChild(createReaderParagraph(html, index, title));
    });

    paragraphCount = paragraphs.length;
    chapterTitle.hidden =
      !title ||
      (paragraphs.length > 0 && isReaderHeadingParagraph(paragraphs[0], title));
    emptyChapter.hidden = paragraphs.length > 0;
    currentPage = 0;
    pendingFragment = typeof targetFragment === "string" ? targetFragment : null;
    pendingRestore = normalizePosition(restorePosition) || {
      paragraphIndex: 0,
      paragraphOffsetPx: 0,
      chapterProgress: 0
    };
    beginLayout();
  }

  function createReaderParagraph(html, index, title) {
    const template = document.createElement("template");
    template.innerHTML = html.trim();
    const headingSource =
      template.content.childElementCount === 1 &&
      template.content.firstElementChild?.classList.contains("reader-heading-source")
        ? template.content.firstElementChild
        : null;
    const isHeading =
      headingSource !== null ||
      (index === 0 && hasMatchingReaderHeadingText(html, title));
    const element = document.createElement(isHeading ? "h2" : "p");
    element.dataset.readerParagraphIndex = String(index);
    element.className = isHeading
      ? index === 0
        ? "reader-chapter-heading"
        : "reader-section-heading"
      : "reader-paragraph";

    if (headingSource) {
      element.append(...Array.from(headingSource.childNodes));
    } else {
      element.append(template.content);
    }
    if (!isHeading && isStandaloneBlockImageParagraph(element)) {
      element.classList.add("reader-illustration-block");
    }
    return element;
  }

  function isReaderHeadingParagraph(html, title) {
    const template = document.createElement("template");
    template.innerHTML = html.trim();
    return (
      (template.content.childElementCount === 1 &&
        template.content.firstElementChild?.classList.contains("reader-heading-source")) ||
      hasMatchingReaderHeadingText(html, title)
    );
  }

  function hasMatchingReaderHeadingText(html, title) {
    const template = document.createElement("template");
    template.innerHTML = html;
    template.content.querySelectorAll("rt, rp").forEach((node) => node.remove());
    return (
      normalizeHeadingText(template.content.textContent || "") ===
      normalizeHeadingText(title)
    );
  }

  function normalizeHeadingText(value) {
    return value.normalize("NFKC").replace(/[\s\p{P}\p{S}]+/gu, "");
  }

  function isStandaloneBlockImageParagraph(element) {
    return (
      element.querySelector("img.reader-image-block") !== null &&
      (element.textContent || "").replace(/\u00a0/g, " ").trim().length === 0
    );
  }

  function isVerticalFlow() {
    return document.body.dataset.direction === "vertical";
  }

  function isPageTurn() {
    return document.body.dataset.mode === "pageTurn";
  }

  function pageExtent() {
    return isVerticalFlow() || isPageTurn()
      ? Math.max(viewport.clientWidth, 1)
      : Math.max(viewport.clientHeight, 1);
  }

  function forwardOffset() {
    if (isVerticalFlow()) {
      return maximumHorizontalOffset() - viewport.scrollLeft;
    }
    if (isPageTurn()) {
      return viewport.scrollLeft;
    }
    return viewport.scrollTop;
  }

  function maximumHorizontalOffset() {
    return Math.max(0, viewport.scrollWidth - viewport.clientWidth);
  }

  function scrollToPage(pageIndex, behavior) {
    const extent = pageExtent();
    viewport.scrollTo({
      left: isVerticalFlow()
        ? maximumHorizontalOffset() - pageIndex * extent
        : isPageTurn() ? pageIndex * extent : 0,
      top: isVerticalFlow() || isPageTurn() ? 0 : pageIndex * extent,
      behavior
    });
  }

  function beginLayout() {
    layoutStartedAt = performance.now();
    isLayoutPending = true;
    scheduleMeasure();
  }

  function measure() {
    if (viewport.clientWidth < 2 || viewport.clientHeight < 2) {
      scheduleMeasure();
      return;
    }
    const extent = pageExtent();
    const contentExtent = isVerticalFlow() || isPageTurn()
      ? publication.scrollWidth
      : publication.scrollHeight;
    pageCount = Math.max(1, Math.ceil(contentExtent / extent));
    currentPage = Math.min(currentPage, pageCount - 1);
    restorePositionAfterLayout();
    if (isLayoutPending) {
      layoutDuration = Math.max(1, Math.round(performance.now() - layoutStartedAt));
      isLayoutPending = false;
    }
    send(
      `ready|${pageCount}|${layoutDuration}|${paragraphCount}|` +
      `${viewport.clientWidth}|${viewport.clientHeight}|${publication.scrollWidth}|${publication.scrollHeight}`
    );
    publishProgress();
  }

  function scheduleMeasure() {
    cancelAnimationFrame(pendingMeasure);
    pendingMeasure = requestAnimationFrame(() => {
      pendingMeasure = requestAnimationFrame(measure);
    });
  }

  function publishProgress() {
    if (!isPageTurn()) {
      currentPage = Math.min(
        pageCount - 1,
        Math.max(0, Math.round(forwardOffset() / pageExtent()))
      );
    }
    const position = capturePosition();
    send(
      `progress|${currentPage}|${pageCount}|${position.paragraphIndex}|` +
      `${position.paragraphOffsetPx}|${position.chapterProgress}`
    );
  }

  function applyConfig(direction, mode, appearance, restorePosition) {
    const preservedPosition =
      pendingRestore ||
      (publicationKey ? capturePosition() : normalizePosition(restorePosition));
    document.body.dataset.direction = direction;
    document.body.dataset.mode = mode;
    applyAppearance(appearance);
    pendingRestore = preservedPosition;
    beginLayout();
  }

  function applyAppearance(appearance) {
    const style = document.documentElement.style;
    style.setProperty("--reader-bg", appearance.backgroundColor);
    style.setProperty("--reader-text", appearance.textColor);
    style.setProperty("--reader-font-family", appearance.fontFamily);
    style.setProperty("--reader-font-size", `${appearance.fontSize}px`);
    style.setProperty("--reader-letter-spacing", `${appearance.letterSpacing}em`);
    style.setProperty("--reader-line-height", String(appearance.lineHeight));
    style.setProperty("--reader-paragraph-spacing", `${appearance.paragraphSpacing}rem`);
    style.setProperty("--reader-content-width", `${appearance.contentWidth}rem`);
    style.setProperty("--page-inline", `${appearance.pageInline}rem`);
    style.setProperty("--page-block", `${appearance.pageBlock}rem`);
    style.colorScheme = appearance.backgroundColor === "#1a1a1a" ? "dark" : "light";
    publication.style.paddingTop = `${appearance.marginTop}rem`;
    publication.style.paddingRight = `${appearance.marginRight}rem`;
    publication.style.paddingBottom = `${appearance.marginBottom}rem`;
    publication.style.paddingLeft = `${appearance.marginLeft}rem`;
  }

  function normalizePosition(position) {
    if (!position || !Number.isInteger(position.paragraphIndex)) {
      return null;
    }

    return {
      paragraphIndex: Math.max(position.paragraphIndex, 0),
      paragraphOffsetPx: Number.isFinite(position.paragraphOffsetPx)
        ? position.paragraphOffsetPx
        : 0,
      chapterProgress: Number.isFinite(position.chapterProgress)
        ? Math.min(Math.max(position.chapterProgress, 0), 1)
        : 0
    };
  }

  function capturePosition() {
    const viewportRect = viewport.getBoundingClientRect();
    const fragments = Array.from(
      chapterBody.querySelectorAll("[data-reader-paragraph-index]")
    );
    const isVertical = isVerticalFlow();
    const isPaged = isPageTurn();
    const anchorX = isVertical ? viewportRect.right - 48 : viewportRect.left + 48;
    const anchorY = viewportRect.top + 48;
    let current = fragments[0] || null;
    let currentRect = current ? current.getBoundingClientRect() : viewportRect;
    let bestDistance = Number.POSITIVE_INFINITY;

    fragments.forEach((fragment) => {
      const rects = Array.from(fragment.getClientRects());
      rects.forEach((rect) => {
        const overlapsViewport =
          rect.right >= viewportRect.left &&
          rect.left <= viewportRect.right &&
          rect.bottom >= viewportRect.top &&
          rect.top <= viewportRect.bottom;
        if (!overlapsViewport) {
          return;
        }
        const distance = isVertical
          ? Math.abs(rect.right - anchorX)
          : isPaged
            ? Math.abs(rect.left - anchorX)
            : Math.abs(rect.top - anchorY);
        if (distance < bestDistance) {
          bestDistance = distance;
          current = fragment;
          currentRect = rect;
        }
      });
    });

    const maxOffset = isVertical
      ? maximumHorizontalOffset()
      : isPaged
        ? Math.max(0, viewport.scrollWidth - viewport.clientWidth)
        : Math.max(0, viewport.scrollHeight - viewport.clientHeight);
    const chapterProgress = maxOffset <= 0
      ? 0
      : Math.min(Math.max(forwardOffset() / maxOffset, 0), 1);

    return {
      paragraphIndex: current
        ? Number(current.dataset.readerParagraphIndex) || 0
        : 0,
      paragraphOffsetPx: isVertical
        ? viewportRect.right - currentRect.right
        : isPaged
          ? viewportRect.left - currentRect.left
          : currentRect.top - viewportRect.top,
      chapterProgress
    };
  }

  function restorePositionAfterLayout() {
    if (pendingFragment !== null) {
      const fragment = pendingFragment;
      pendingFragment = null;
      pendingRestore = null;
      const target = fragment ? document.getElementById(fragment) : publication;
      if (target) {
        scrollTargetIntoView(target, 0);
      } else {
        scrollToPage(0, "auto");
        currentPage = 0;
      }
      send("fragment-applied");
      return;
    }

    const position = pendingRestore;
    pendingRestore = null;
    if (!position) {
      scrollToPage(0, "auto");
      currentPage = 0;
      return;
    }

    const target = chapterBody.querySelector(
      `[data-reader-paragraph-index="${position.paragraphIndex}"]`
    );
    if (target) {
      scrollTargetIntoView(target, position.paragraphOffsetPx);
      return;
    }

    currentPage = Math.round((pageCount - 1) * position.chapterProgress);
    scrollToPage(currentPage, "auto");
  }

  function scrollTargetIntoView(target, offset) {
    const viewportRect = viewport.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    if (isVerticalFlow()) {
      const delta = viewportRect.right - targetRect.right - offset;
      viewport.scrollLeft -= delta;
      currentPage = Math.min(
        pageCount - 1,
        Math.max(0, Math.round(forwardOffset() / pageExtent()))
      );
    } else if (isPageTurn()) {
      const absoluteOffset = viewport.scrollLeft + targetRect.left - viewportRect.left;
      currentPage = Math.min(
        pageCount - 1,
        Math.max(0, Math.floor(absoluteOffset / pageExtent()))
      );
      scrollToPage(currentPage, "auto");
    } else {
      viewport.scrollTop += targetRect.top - viewportRect.top - offset;
    }
  }

  function navigateToFragment(fragment) {
    const target = fragment ? document.getElementById(fragment) : publication;
    if (!target) {
      return;
    }
    scrollTargetIntoView(target, 0);
    publishProgress();
  }

  function goRelative(delta) {
    const nextPage = Math.min(pageCount - 1, Math.max(0, currentPage + delta));
    currentPage = nextPage;
    scrollToPage(nextPage, "smooth");
    if (isPageTurn()) {
      publishProgress();
    }
  }

  function goToPage(pageIndex) {
    currentPage = Math.min(pageCount - 1, Math.max(0, pageIndex));
    scrollToPage(currentPage, "auto");
    publishProgress();
  }

  function selectionPage(rect, edge) {
    const offset = isVerticalFlow()
      ? publication.scrollWidth - (rect[edge] + viewport.scrollLeft)
      : isPageTurn()
        ? rect[edge] + viewport.scrollLeft
        : rect[edge] + viewport.scrollTop;
    return Math.min(pageCount - 1, Math.max(0, Math.floor(offset / pageExtent())));
  }

  function publishSelection() {
    const selection = window.getSelection();
    const text = selection ? selection.toString().trim() : "";

    if (!selection || selection.rangeCount === 0 || !text) {
      if (lastSelectionMessage !== "selection-cleared") {
        lastSelectionMessage = "selection-cleared";
        send(lastSelectionMessage);
      }
      return;
    }

    const rect = selection.getRangeAt(0).getBoundingClientRect();
    const startPage = selectionPage(rect, isVerticalFlow() ? "right" : isPageTurn() ? "left" : "top");
    const endPage = selectionPage(rect, isVerticalFlow() ? "left" : isPageTurn() ? "right" : "bottom");
    const message = `selection|${Math.min(startPage, endPage)}|${Math.max(
      startPage,
      endPage
    )}|${encodeURIComponent(text)}`;

    if (message !== lastSelectionMessage) {
      lastSelectionMessage = message;
      send(message);
    }
  }

  viewport.addEventListener("scroll", publishProgress, {passive: true});
  new ResizeObserver(() => {
    if (!isLayoutPending && publicationKey) {
      pendingRestore = capturePosition();
      beginLayout();
      return;
    }
    scheduleMeasure();
  }).observe(viewport);
  document.addEventListener("selectionchange", publishSelection);
  viewport.addEventListener("dblclick", (event) => {
    if (
      event.clientX >= viewport.clientWidth / 3 &&
      event.clientX <= viewport.clientWidth * 2 / 3
    ) {
      send("fullscreen-toggle");
    }
  });
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (!link) {
      return;
    }
    event.preventDefault();
    const targetChapter = link.dataset.readerTargetChapter;
    if (targetChapter) {
      const targetFragment = link.dataset.readerTargetFragment || "";
      if (targetChapter === currentChapterId) {
        navigateToFragment(targetFragment);
      } else {
        send(
          `internal|${encodeURIComponent(targetChapter)}|` +
          `${encodeURIComponent(targetFragment)}`
        );
      }
      return;
    }
    send(`blocked|${encodeURIComponent(link.href)}`);
  });

  window.koyomiReader = {
    applyConfig,
    goRelative,
    goToPage,
    setPublication
  };

  scheduleMeasure();
})();
