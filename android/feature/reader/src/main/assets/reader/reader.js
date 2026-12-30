(() => {
  const viewport = document.getElementById("viewport");
  const publication = document.getElementById("publication");
  const chapterTitle = document.getElementById("chapter-title");
  const chapterBody = document.getElementById("chapter-body");
  const emptyChapter = document.getElementById("empty-chapter");
  const pageTrack = document.getElementById("page-track");
  const pageFrame = document.getElementById("page-frame");
  const pageMeasure = document.getElementById("page-measure");
  let currentPage = 0;
  let pageCount = 1;
  let pages = [[]];
  let paragraphCount = 0;
  let publicationKey = "";
  let currentChapterId = "";
  let lastSelectionMessage = "";
  let pendingMeasure = 0;
  let pendingRestore = null;
  let pendingNavigationTarget = null;
  let layoutStartedAt = performance.now();
  let layoutDuration = 0;
  let isLayoutPending = true;
  let isPageTransitionActive = false;
  let pointerState = null;
  let lastReaderOffset = 0;
  let lastReaderActivityAt = Number.NEGATIVE_INFINITY;
  let pageTransitionFrame = 0;
  let pageTransitionSettlePage = null;
  let pageTransitionTimer = 0;
  let selectionController = null;
  let scrollNavigation = null;
  let layoutSignature = "";
  let cancelPreloadTask = null;
  let preloadGeneration = 0;
  let preloadedPublications = new Map();
  const layoutCache = new Map();
  const pageSurfaceCache = new Map();

  const PAGE_SLIDE_DURATION_MS = 360;
  const PAGE_DRAG_ACTIVATION_PX = 8;
  const PAGE_TURN_SIDE_ZONE_RATIO = 0.35;
  const EDGE_PULL_TRIGGER_PX = 48;
  const EDGE_PULL_RESISTANCE = 0.78;
  const LAYOUT_CACHE_ENTRY_LIMIT = 3;
  const READER_ACTIVITY_THROTTLE_MS = 250;

  function send(message) {
    if (window.KoyomiBridge && typeof window.KoyomiBridge.postMessage === "function") {
      window.KoyomiBridge.postMessage(message);
    }
  }

  function publishReaderActivity(force = false) {
    const now = performance.now();
    if (!force && now - lastReaderActivityAt < READER_ACTIVITY_THROTTLE_MS) {
      return;
    }
    lastReaderActivityAt = now;
    send("reader-activity");
  }

  function setPublication(
    key,
    selectedChapterId,
    title,
    paragraphs,
    restorePosition,
    navigationTarget,
    hasPreviousChapter,
    hasNextChapter,
    bookStylesheet
  ) {
    window.KoyomiBookStyles?.apply(bookStylesheet);
    selectionController?.reset();
    scrollNavigation?.reset(false);
    setPreviousBook("");
    setNextBook("");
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
    pendingNavigationTarget = normalizeNavigationTarget(navigationTarget);
    pendingRestore = normalizePosition(restorePosition);
    scrollNavigation?.setAvailability(
      hasPreviousChapter,
      hasNextChapter
    );
    resetPageTrack();
    if (!restoreCachedPageLayout()) {
      beginLayout();
    }
  }

  function createReaderParagraph(html, index, title) {
    const template = document.createElement("template");
    template.innerHTML = html.trim();
    window.KoyomiBookStyles?.hoistInlineStyles(template.content);
    const headingSource =
      template.content.childElementCount === 1 &&
      template.content.firstElementChild?.classList.contains("reader-heading-source")
        ? template.content.firstElementChild
        : null;
    const isIllustration = isStandaloneBlockImageParagraph(headingSource || template.content);
    const isHeading =
      !isIllustration && (
        headingSource !== null ||
        (index === 0 && hasMatchingReaderHeadingText(html, title))
      );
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
    if (isIllustration) {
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

  function setForwardOffset(offset) {
    const clamped = Math.min(Math.max(offset, 0), maximumForwardOffset());
    if (isVerticalFlow()) {
      viewport.scrollLeft = maximumHorizontalOffset() - clamped;
    } else if (isPageTurn()) {
      viewport.scrollLeft = clamped;
    } else {
      viewport.scrollTop = clamped;
    }
  }

  function maximumForwardOffset() {
    return isVerticalFlow() || isPageTurn()
      ? maximumHorizontalOffset()
      : Math.max(0, viewport.scrollHeight - viewport.clientHeight);
  }

  function maximumHorizontalOffset() {
    return Math.max(0, viewport.scrollWidth - viewport.clientWidth);
  }

  function scrollToPage(pageIndex, behavior) {
    if (isPageTurn()) {
      currentPage = Math.min(pageCount - 1, Math.max(0, pageIndex));
      mountPageTrack(currentPage);
      return;
    }
    const extent = pageExtent();
    viewport.scrollTo({
      left: isVerticalFlow()
        ? maximumHorizontalOffset() - pageIndex * extent
        : 0,
      top: isVerticalFlow() ? 0 : pageIndex * extent,
      behavior
    });
  }

  function beginLayout() {
    layoutStartedAt = performance.now();
    isLayoutPending = true;
    scheduleMeasure();
  }

  document.fonts.addEventListener("loadingdone", () => {
    pendingRestore = pendingRestore || capturePosition();
    layoutCache.clear();
    clearPageSurfaceCache();
    beginLayout();
  });

  function measure() {
    if (viewport.clientWidth < 2 || viewport.clientHeight < 2) {
      scheduleMeasure();
      return;
    }
    if (isPageTurn()) {
      const pageWidth = Math.max(pageFrame.clientWidth, 1);
      const pageHeight = Math.max(pageFrame.clientHeight, 1);
      const flow = isVerticalFlow() ? "vertical" : "horizontal";
      pageMeasure.className =
        `reader-content reader-page-content reader-${flow}-page-content`;
      pageMeasure.style.width = `${pageWidth}px`;
      pageMeasure.style.height = `${pageHeight}px`;
      const cacheKey = currentLayoutCacheKey();
      const cachedPages = layoutCache.get(cacheKey);
      pages = cachedPages || window.KoyomiReaderPagination.paginate(
          publicationPageNodes(),
          pageMeasure,
          pageWidth,
          pageHeight,
          flow
        );
      retainLayout(cacheKey, pages);
      pageCount = pages.length;
      pageTrack.dataset.pageCount = String(pageCount);
      clearPageSurfaceCache();
    } else {
      const extent = pageExtent();
      const contentExtent = isVerticalFlow()
        ? publication.scrollWidth
        : publication.scrollHeight;
      pageCount = Math.max(1, Math.ceil(contentExtent / extent));
      pages = [[]];
      resetPageTrack();
    }
    currentPage = Math.min(currentPage, pageCount - 1);
    restorePositionAfterLayout();
    if (isLayoutPending) {
      layoutDuration = Math.max(1, Math.round(performance.now() - layoutStartedAt));
      isLayoutPending = false;
    }
    const renderedWidth = isPageTurn()
      ? pageCount * viewport.clientWidth
      : publication.scrollWidth;
    const renderedHeight = isPageTurn()
      ? viewport.clientHeight
      : publication.scrollHeight;
    send(
      `ready|${pageCount}|${layoutDuration}|${paragraphCount}|` +
      `${viewport.clientWidth}|${viewport.clientHeight}|${renderedWidth}|${renderedHeight}`
    );
    publishProgress();
    schedulePreloadedLayouts();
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

  function applyConfig(
    direction,
    mode,
    appearance,
    restorePosition,
    forceRestore,
    scrollNavigationLabels
  ) {
    scrollNavigation?.reset(false);
    selectionController?.reset();
    const requestedRestore = normalizePosition(restorePosition);
    const preservedPosition = forceRestore && requestedRestore
      ? requestedRestore
      : pendingRestore ||
        (publicationKey && !isLayoutPending
          ? capturePosition()
          : requestedRestore);
    document.body.dataset.direction = direction;
    document.body.dataset.mode = mode;
    scrollNavigation?.setLabels(scrollNavigationLabels);
    scrollNavigation?.reset(false);
    layoutSignature = JSON.stringify([direction, mode, appearance]);
    applyAppearance(appearance);
    pendingRestore = preservedPosition;
    beginLayout();
  }

  function applyAppearance(appearance) {
    const style = document.documentElement.style;
    style.setProperty("--reader-bg", appearance.backgroundColor);
    style.setProperty("--reader-text", appearance.textColor);
    style.setProperty("--reader-link", appearance.linkColor);
    style.setProperty("--reader-font-family", appearance.fontFamily);
    style.setProperty("--reader-font-size", `${appearance.fontSize}px`);
    style.setProperty("--reader-letter-spacing", `${appearance.letterSpacing}em`);
    style.setProperty("--reader-line-height", String(appearance.lineHeight));
    style.setProperty("--reader-paragraph-spacing", `${appearance.paragraphSpacing}rem`);
    style.setProperty("--reader-content-width", `${appearance.contentWidth}rem`);
    style.setProperty("--page-inline", `${appearance.pageInline}rem`);
    style.setProperty("--page-block", `${appearance.pageBlock}rem`);
    style.setProperty("--reader-margin-top", `${appearance.marginTop}rem`);
    style.setProperty("--reader-margin-right", `${appearance.marginRight}rem`);
    style.setProperty("--reader-margin-bottom", `${appearance.marginBottom}rem`);
    style.setProperty("--reader-margin-left", `${appearance.marginLeft}rem`);
    style.setProperty(
      "--reader-heading-font-size",
      `${Math.max(appearance.fontSize + 8, 24)}px`
    );
    style.setProperty(
      "--reader-heading-spacing",
      `${Math.max(appearance.paragraphSpacing + 1, 2)}rem`
    );
    style.setProperty(
      "--reader-section-heading-spacing",
      `${Math.max(appearance.paragraphSpacing, 1.5)}rem`
    );
    style.colorScheme = appearance.backgroundColor === "#1a1a1a" ? "dark" : "light";
    publication.style.paddingTop = `${appearance.marginTop}rem`;
    publication.style.paddingRight = `${appearance.marginRight}rem`;
    publication.style.paddingBottom = `${appearance.marginBottom}rem`;
    publication.style.paddingLeft = `${appearance.marginLeft}rem`;
  }

  function publicationPageNodes() {
    return [
      ...(chapterTitle.hidden ? [] : [chapterTitle]),
      ...chapterBody.children,
      ...(emptyChapter.hidden ? [] : [emptyChapter])
    ];
  }

  function createPublicationPageNodes(title, paragraphs) {
    const titleElement = document.createElement("h2");
    titleElement.className = "reader-chapter-heading";
    titleElement.textContent = title;
    titleElement.hidden =
      !title ||
      (paragraphs.length > 0 && isReaderHeadingParagraph(paragraphs[0], title));
    const bodyNodes = paragraphs.map((html, index) =>
      createReaderParagraph(html, index, title)
    );
    const emptyElement = document.createElement("p");
    emptyElement.className = "reader-paragraph";
    emptyElement.textContent = "This chapter is empty.";
    return [
      ...(titleElement.hidden ? [] : [titleElement]),
      ...bodyNodes,
      ...(paragraphs.length > 0 ? [] : [emptyElement])
    ];
  }

  function currentLayoutCacheKey(key = publicationKey) {
    return [
      key,
      layoutSignature,
      Math.max(pageFrame.clientWidth, 1),
      Math.max(pageFrame.clientHeight, 1)
    ].join(":");
  }

  function restoreCachedPageLayout() {
    if (!isPageTurn() || !publicationKey) {
      return false;
    }
    const cacheKey = currentLayoutCacheKey();
    const cachedPages = layoutCache.get(cacheKey);
    if (!cachedPages) {
      return false;
    }
    cancelAnimationFrame(pendingMeasure);
    layoutStartedAt = performance.now();
    isLayoutPending = true;
    pages = cachedPages;
    retainLayout(cacheKey, pages);
    pageCount = pages.length;
    pageTrack.dataset.pageCount = String(pageCount);
    currentPage = Math.min(currentPage, pageCount - 1);
    restorePositionAfterLayout();
    layoutDuration = Math.max(1, Math.round(performance.now() - layoutStartedAt));
    isLayoutPending = false;
    send(
      `ready|${pageCount}|${layoutDuration}|${paragraphCount}|` +
      `${viewport.clientWidth}|${viewport.clientHeight}|` +
      `${pageCount * viewport.clientWidth}|${viewport.clientHeight}`
    );
    publishProgress();
    schedulePreloadedLayouts();
    return true;
  }

  function preloadPublications(publications) {
    preloadedPublications = new Map(
      publications.map((item) => [item.key, item])
    );
    trimLayoutCache();
    schedulePreloadedLayouts();
  }

  function schedulePreloadedLayouts() {
    preloadGeneration += 1;
    const generation = preloadGeneration;
    cancelPreloadTask?.();
    cancelPreloadTask = null;
    if (!isPageTurn() || isLayoutPending || pageFrame.clientWidth < 2 ||
        pageFrame.clientHeight < 2) {
      return;
    }
    const queue = Array.from(preloadedPublications.values())
      .filter((item) => item.key !== publicationKey)
      .filter((item) => !layoutCache.has(currentLayoutCacheKey(item.key)));

    const paginateNext = () => {
      cancelPreloadTask = null;
      if (generation !== preloadGeneration || queue.length === 0) {
        return;
      }
      const item = queue.shift();
      const pageWidth = Math.max(pageFrame.clientWidth, 1);
      const pageHeight = Math.max(pageFrame.clientHeight, 1);
      const flow = isVerticalFlow() ? "vertical" : "horizontal";
      pageMeasure.className =
        `reader-content reader-page-content reader-${flow}-page-content`;
      pageMeasure.style.width = `${pageWidth}px`;
      pageMeasure.style.height = `${pageHeight}px`;
      const preloadedPages = window.KoyomiReaderPagination.paginate(
        createPublicationPageNodes(item.title, item.paragraphs),
        pageMeasure,
        pageWidth,
        pageHeight,
        flow
      );
      retainLayout(currentLayoutCacheKey(item.key), preloadedPages);
      if (queue.length > 0) {
        cancelPreloadTask = scheduleIdleTask(paginateNext);
      }
    };

    if (queue.length > 0) {
      cancelPreloadTask = scheduleIdleTask(paginateNext);
    }
  }

  function scheduleIdleTask(callback) {
    if (typeof window.requestIdleCallback === "function") {
      const task = window.requestIdleCallback(callback, {timeout: 250});
      return () => window.cancelIdleCallback(task);
    }
    const task = window.setTimeout(callback, 0);
    return () => window.clearTimeout(task);
  }

  function retainLayout(key, cachedPages) {
    layoutCache.delete(key);
    layoutCache.set(key, cachedPages);
    trimLayoutCache();
  }

  function trimLayoutCache() {
    const retainedKeys = new Set([
      ...(publicationKey ? [currentLayoutCacheKey()] : []),
      ...Array.from(preloadedPublications.keys(), currentLayoutCacheKey)
    ]);
    for (const key of layoutCache.keys()) {
      if (!retainedKeys.has(key)) {
        layoutCache.delete(key);
      }
    }
    while (layoutCache.size > LAYOUT_CACHE_ENTRY_LIMIT) {
      layoutCache.delete(layoutCache.keys().next().value);
    }
  }

  function normalizePosition(position) {
    if (!position || !Number.isInteger(position.paragraphIndex)) {
      return null;
    }

    return {
      atBookEnd: position.atBookEnd === true,
      paragraphIndex: Math.max(position.paragraphIndex, 0),
      paragraphOffsetPx: Number.isFinite(position.paragraphOffsetPx)
        ? position.paragraphOffsetPx
        : 0,
      chapterProgress: Number.isFinite(position.chapterProgress)
        ? Math.min(Math.max(position.chapterProgress, 0), 1)
        : 0
    };
  }

  function normalizeNavigationTarget(target) {
    if (!target || !["start", "end", "fragment"].includes(target.type)) {
      return null;
    }
    return {
      type: target.type,
      id: typeof target.id === "string" ? target.id : ""
    };
  }

  function capturePosition() {
    const viewportRect = viewport.getBoundingClientRect();
    const fragments = Array.from(
      (isPageTurn() ? activePageSurface() : chapterBody)
        ?.querySelectorAll("[data-reader-paragraph-index]") || []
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

    const maxOffset = isPaged
      ? pageCount - 1
      : isVertical
        ? maximumHorizontalOffset()
        : Math.max(0, viewport.scrollHeight - viewport.clientHeight);
    const currentOffset = isPaged ? currentPage : forwardOffset();
    const chapterProgress = maxOffset <= 0
      ? 0
      : Math.min(Math.max(currentOffset / maxOffset, 0), 1);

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
    if (pendingNavigationTarget !== null) {
      const target = pendingNavigationTarget;
      pendingNavigationTarget = null;
      pendingRestore = null;
      if (target.type === "end") {
        scrollToPage(pageCount - 1, "auto");
      } else if (target.type === "fragment") {
        const fragmentTarget = target.id
          ? document.getElementById(target.id)
          : publication;
        if (fragmentTarget) {
          scrollTargetIntoView(fragmentTarget, 0);
        } else {
          scrollToPage(0, "auto");
          currentPage = 0;
        }
      } else {
        scrollToPage(0, "auto");
      }
      send("navigation-applied");
      return;
    }

    const position = pendingRestore;
    pendingRestore = null;
    if (!position) {
      scrollToPage(0, "auto");
      currentPage = 0;
      return;
    }

    if (position.atBookEnd) {
      scrollToPage(pageCount - 1, "auto");
      currentPage = pageCount - 1;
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
    if (isPageTurn()) {
      currentPage = findTargetPage(target);
      mountPageTrack(currentPage);
      return;
    }
    const viewportRect = viewport.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    if (isVerticalFlow()) {
      const delta = viewportRect.right - targetRect.right - offset;
      viewport.scrollLeft -= delta;
      currentPage = Math.min(
        pageCount - 1,
        Math.max(0, Math.round(forwardOffset() / pageExtent()))
      );
    } else {
      viewport.scrollTop += targetRect.top - viewportRect.top - offset;
    }
  }

  function findTargetPage(target) {
    const targetId = target.id;
    const paragraphIndex = target.dataset?.readerParagraphIndex;
    const pageIndex = pages.findIndex((pageNodes) => pageNodes.some((node) => {
      if (targetId && elementOrDescendantMatches(node, `#${CSS.escape(targetId)}`)) {
        return true;
      }
      return paragraphIndex !== undefined &&
        elementOrDescendantMatches(
          node,
          `[data-reader-paragraph-index="${paragraphIndex}"]`
        );
    }));
    return pageIndex >= 0 ? pageIndex : 0;
  }

  function elementOrDescendantMatches(node, selector) {
    return node.nodeType === Node.ELEMENT_NODE &&
      (node.matches(selector) || node.querySelector(selector) !== null);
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
    if (isPageTurn()) {
      requestPageTurn(delta < 0 ? -1 : 1);
      return;
    }
    const nextPage = Math.min(pageCount - 1, Math.max(0, currentPage + delta));
    currentPage = nextPage;
    scrollToPage(nextPage, "auto");
    if (isPageTurn()) {
      publishProgress();
    }
  }

  function goToPage(pageIndex) {
    if (isPageTurn()) {
      completePageTransition();
    }
    const targetPage = Math.min(pageCount - 1, Math.max(0, pageIndex));
    if (isPageTurn() && targetPage !== currentPage) {
      animatePageTurn(targetPage, targetPage > currentPage ? 1 : -1);
      return;
    }
    currentPage = targetPage;
    scrollToPage(targetPage, "auto");
    publishProgress();
  }

  function selectionPage(rect, edge, selectionNode) {
    if (isPageTurn()) {
      const selectionElement = selectionNode?.nodeType === Node.ELEMENT_NODE
        ? selectionNode
        : selectionNode?.parentElement;
      const surface = selectionElement?.closest(".reader-page-surface");
      return surface ? Number(surface.dataset.pageIndex) : currentPage;
    }
    const offset = isVerticalFlow()
      ? publication.scrollWidth - (rect[edge] + viewport.scrollLeft)
      : rect[edge] + viewport.scrollTop;
    return Math.min(pageCount - 1, Math.max(0, Math.floor(offset / pageExtent())));
  }

  function publishNativeSelection() {
    if (selectionController?.isCustomActive()) {
      return;
    }
    const selection = window.getSelection();
    const text = selection ? selection.toString().trim() : "";

    if (!selection || selection.rangeCount === 0 || !text) {
      publishSelectionCleared();
      return;
    }

    const rect = selection.getRangeAt(0).getBoundingClientRect();
    publishSelectionRange(
      selection.getRangeAt(0),
      selection.anchorNode,
      selection.focusNode,
      rect
    );
  }

  function publishCustomSelection(selection) {
    if (!selection) {
      publishSelectionCleared();
      return;
    }
    publishSelectionRange(
      selection.range,
      selection.anchor.node,
      selection.focus.node,
      selection.focusRect
    );
  }

  function publishSelectionRange(range, anchorNode, focusNode, rect) {
    const text = range.toString().trim();
    if (!text) {
      publishSelectionCleared();
      return;
    }
    const startPage = selectionPage(
      rect,
      isVerticalFlow() ? "right" : "top",
      anchorNode
    );
    const endPage = selectionPage(
      rect,
      isVerticalFlow() ? "left" : "bottom",
      focusNode
    );
    const message = `selection|${Math.min(startPage, endPage)}|${Math.max(
      startPage,
      endPage
    )}|${encodeURIComponent(text)}|${rect.left}|${rect.top}|${rect.right}|${rect.bottom}`;

    if (message !== lastSelectionMessage) {
      lastSelectionMessage = message;
      send(message);
    }
  }

  function publishSelectionCleared() {
    if (lastSelectionMessage !== "selection-cleared") {
      lastSelectionMessage = "selection-cleared";
      send(lastSelectionMessage);
    }
  }

  function hasSelection() {
    const selection = window.getSelection();
    return Boolean(
      selectionController?.hasSelection() ||
      (selection && selection.rangeCount > 0 && selection.toString().trim())
    );
  }

  function pageTurnFlowSign() {
    return isVerticalFlow() ? 1 : -1;
  }

  function pageDirectionFromDelta(deltaX) {
    return deltaX * pageTurnFlowSign() > 0 ? 1 : -1;
  }

  function pageDirectionFromTap(clientX) {
    const ratio = clientX / Math.max(viewport.clientWidth, 1);
    if (ratio >= PAGE_TURN_SIDE_ZONE_RATIO && ratio <= 1 - PAGE_TURN_SIDE_ZONE_RATIO) {
      return 0;
    }
    if (isVerticalFlow()) {
      return ratio < PAGE_TURN_SIDE_ZONE_RATIO ? 1 : -1;
    }
    return ratio < PAGE_TURN_SIDE_ZONE_RATIO ? -1 : 1;
  }

  function requestPageTurn(direction) {
    if (hasSelection() || isLayoutPending) {
      return;
    }
    completePageTransition();
    const targetPage = currentPage + direction;
    if (targetPage < 0) {
      send("previous-page");
      return;
    }
    if (targetPage >= pageCount) {
      send("next-page");
      return;
    }
    animatePageTurn(targetPage, direction);
  }

  function animatePageTurn(targetPage, direction) {
    clearPageTransition();
    mountPageTrack(currentPage, targetPage, direction);
    pageTrack.style.transition = "none";
    pageTrack.style.transform = "translate3d(0, 0, 0)";
    pageTrack.getBoundingClientRect();
    isPageTransitionActive = true;
    pageTransitionSettlePage = targetPage;
    pageTransitionFrame = requestAnimationFrame(() => {
      pageTransitionFrame = 0;
      if (!isPageTransitionActive || pageTransitionSettlePage !== targetPage) {
        return;
      }
      settlePageTrack(targetPage, direction, true);
    });
  }

  function settlePageTrack(targetPage, direction, shouldCommit) {
    clearTimeout(pageTransitionTimer);
    pageTransitionSettlePage = shouldCommit ? targetPage : currentPage;
    pageTrack.style.transition =
      `transform ${PAGE_SLIDE_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
    pageTrack.style.transform = shouldCommit
      ? `translate3d(${pageSettleOffset(direction)}px, 0, 0)`
      : "translate3d(0, 0, 0)";
    isPageTransitionActive = true;
    pageTransitionTimer = setTimeout(
      completePageTransition,
      PAGE_SLIDE_DURATION_MS
    );
  }

  function completePageTransition() {
    if (!isPageTransitionActive) {
      return false;
    }
    const settlePage = pageTransitionSettlePage;
    clearPageTransition();
    if (settlePage !== null) {
      currentPage = settlePage;
    }
    mountPageTrack(currentPage);
    publishProgress();
    return true;
  }

  function clearPageTransition() {
    cancelAnimationFrame(pageTransitionFrame);
    clearTimeout(pageTransitionTimer);
    pageTransitionFrame = 0;
    pageTransitionTimer = 0;
    pageTransitionSettlePage = null;
    isPageTransitionActive = false;
  }

  function pageSettleOffset(direction) {
    return direction * pageTurnFlowSign() * Math.max(viewport.clientWidth, 1);
  }

  function mountPageTrack(basePage, targetPage = null, direction = 0) {
    clearSelectionTrackStyles();
    pageTrack.style.transition = "none";
    pageTrack.style.transform = "translate3d(0, 0, 0)";
    pageTrack.replaceChildren(getPageSurface(basePage, 0, false));
    if (targetPage !== null && targetPage !== basePage) {
      pageTrack.appendChild(
        getPageSurface(
          targetPage,
          pageTurnFlowSign() * direction === 1 ? -100 : 100,
          false
        )
      );
    }
    warmAdjacentPageSurfaces(basePage, targetPage);
    pageTrack.setAttribute("aria-hidden", "false");
  }

  function getPageSurface(pageIndex, offsetPercent, ariaHidden) {
    const cachedSurface = pageSurfaceCache.get(pageIndex);
    if (cachedSurface) {
      cachedSurface.style.transform = `translate3d(${offsetPercent}%, 0, 0)`;
      cachedSurface.setAttribute("aria-hidden", String(ariaHidden));
      return cachedSurface;
    }
    const surface = document.createElement("section");
    surface.className = "reader-page-surface";
    surface.dataset.pageIndex = String(pageIndex);
    surface.style.transform = `translate3d(${offsetPercent}%, 0, 0)`;
    surface.setAttribute("aria-hidden", String(ariaHidden));
    const content = document.createElement("div");
    content.className =
      `reader-content reader-page-content ` +
      `reader-${isVerticalFlow() ? "vertical" : "horizontal"}-page-content`;
    content.append(
      ...pages[pageIndex].map((node) => node.cloneNode(true))
    );
    surface.appendChild(content);
    pageSurfaceCache.set(pageIndex, surface);
    return surface;
  }

  function warmAdjacentPageSurfaces(basePage, targetPage) {
    const retainedPageIndexes = new Set([
      basePage - 1,
      basePage,
      basePage + 1,
      targetPage
    ]);
    retainedPageIndexes.delete(null);
    retainedPageIndexes.forEach((pageIndex) => {
      if (
        pageIndex !== basePage &&
        pageIndex !== targetPage &&
        pageIndex >= 0 &&
        pageIndex < pageCount
      ) {
        const direction = pageIndex < basePage ? -1 : 1;
        const offset = pageTurnFlowSign() * direction === 1 ? -100 : 100;
        pageTrack.appendChild(getPageSurface(pageIndex, offset, true));
      }
    });
    for (const pageIndex of pageSurfaceCache.keys()) {
      if (!retainedPageIndexes.has(pageIndex)) {
        pageSurfaceCache.delete(pageIndex);
      }
    }
  }

  function clearPageSurfaceCache() {
    pageSurfaceCache.clear();
  }

  function activePageSurface() {
    return pageTrack.querySelector(
      `.reader-page-surface[data-page-index="${currentPage}"]`
    );
  }

  function resetPageTrack() {
    clearPageTransition();
    clearPageSurfaceCache();
    clearSelectionTrackStyles();
    pageTrack.style.transition = "none";
    pageTrack.style.transform = "translate3d(0, 0, 0)";
    pageTrack.replaceChildren();
    delete pageTrack.dataset.pageCount;
    pageTrack.setAttribute("aria-hidden", "true");
  }

  function mountSelectionPages(originPage, mountedThroughPage) {
    clearPageTransition();
    pageTrack.style.transition = "none";
    pageTrack.style.transform = "translate3d(0, 0, 0)";
    pageTrack.classList.add(
      "reader-selection-track",
      isVerticalFlow()
        ? "reader-selection-vertical"
        : "reader-selection-horizontal"
    );
    const selectionSurfaces = [];
    for (let pageIndex = originPage; pageIndex <= mountedThroughPage; pageIndex += 1) {
      selectionSurfaces.push(getPageSurface(pageIndex, 0, false));
    }
    pageTrack.replaceChildren(...selectionSurfaces);
    pageTrack.setAttribute("aria-hidden", "false");
  }

  function clearSelectionTrackStyles() {
    pageTrack.classList.remove(
      "reader-selection-track",
      "reader-selection-horizontal",
      "reader-selection-vertical"
    );
    pageTrack.scrollLeft = 0;
    pageTrack.scrollTop = 0;
  }

  function selectionPointPage(point) {
    const element = point?.node?.nodeType === Node.ELEMENT_NODE
      ? point.node
      : point?.node?.parentElement;
    const surface = element?.closest(".reader-page-surface");
    return surface ? Number(surface.dataset.pageIndex) : null;
  }

  function clearReaderPointerForSelection() {
    const pointer = pointerState;
    pointerState = null;
    if (pointer && viewport.hasPointerCapture(pointer.id)) {
      viewport.releasePointerCapture(pointer.id);
    }
    resetPullSurface(false);
  }

  function isInteractiveTarget(target) {
    return target instanceof Element &&
      target.closest("a,button,input,[role='button']") !== null;
  }

  function onPointerDown(event) {
    publishReaderActivity(true);
    if (
      event.pointerType === "mouse" ||
      isInteractiveTarget(event.target)
    ) {
      return;
    }
    completePageTransition();
    pointerState = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      startedAt: performance.now(),
      dragging: false,
      boundaryDirection: null
    };
  }

  function onPointerMove(event) {
    const pointer = pointerState;
    if (!pointer || pointer.id !== event.pointerId || hasSelection()) {
      return;
    }
    publishReaderActivity();
    const deltaX = event.clientX - pointer.x;
    const deltaY = event.clientY - pointer.y;

    if (isPageTurn()) {
      if (
        !pointer.dragging &&
        (Math.abs(deltaX) < PAGE_DRAG_ACTIVATION_PX ||
          Math.abs(deltaX) < Math.abs(deltaY) * 1.2)
      ) {
        return;
      }
      pointer.dragging = true;
      const direction = pageDirectionFromDelta(deltaX);
      const targetPage = currentPage + direction;
      if (targetPage < 0 || targetPage >= pageCount) {
        pointer.boundaryDirection = direction;
        pointer.targetPage = null;
        pointer.direction = direction;
        event.preventDefault();
        const resisted = Math.min(
          Math.abs(deltaX) * EDGE_PULL_RESISTANCE,
          EDGE_PULL_TRIGGER_PX
        );
        mountPageTrack(currentPage);
        pageTrack.style.transform =
          `translate3d(${Math.sign(deltaX) * resisted}px, 0, 0)`;
        return;
      }
      pointer.boundaryDirection = null;
      if (pointer.targetPage !== targetPage) {
        pointer.targetPage = targetPage;
        pointer.direction = direction;
        mountPageTrack(currentPage, targetPage, direction);
      }
      event.preventDefault();
      viewport.setPointerCapture(event.pointerId);
      const clampedOffset = Math.max(
        -viewport.clientWidth,
        Math.min(viewport.clientWidth, deltaX)
      );
      pageTrack.style.transition = "none";
      pageTrack.style.transform = `translate3d(${clampedOffset}px, 0, 0)`;
      return;
    }

    return;
  }

  function onPointerEnd(event) {
    const pointer = pointerState;
    if (!pointer || pointer.id !== event.pointerId) {
      return;
    }
    pointerState = null;
    if (viewport.hasPointerCapture(event.pointerId)) {
      viewport.releasePointerCapture(event.pointerId);
    }
    publishReaderActivity(true);

    const deltaX = event.clientX - pointer.x;
    const deltaY = event.clientY - pointer.y;
    if (pointer.dragging) {
      event.preventDefault();
      const dragThreshold = Math.min(
        Math.max(viewport.clientWidth * 0.14, 36),
        80
      );
      const shouldCommit =
        Math.abs(deltaX) >= dragThreshold ||
        (Math.abs(deltaX) >= 50 &&
          Math.abs(deltaX) >= Math.abs(deltaY) * 1.25);
      if (pointer.boundaryDirection !== null) {
        resetPullSurface(true);
        if (shouldCommit) {
          send(pointer.boundaryDirection < 0 ? "previous-page" : "next-page");
        }
        return;
      }
      const direction = pointer.direction ?? pageDirectionFromDelta(deltaX);
      const targetPage = pointer.targetPage ?? currentPage + direction;
      settlePageTrack(targetPage, direction, shouldCommit);
      return;
    }

    const movement = Math.hypot(deltaX, deltaY);
    const pressDuration = performance.now() - pointer.startedAt;
    if (movement > 10 || pressDuration >= 450 || hasSelection()) {
      return;
    }
    if (isPageTurn()) {
      const direction = pageDirectionFromTap(event.clientX);
      if (direction === 0) send("ui-toggle");
      else requestPageTurn(direction);
    } else {
      send("ui-toggle");
    }
  }

  function resetPullSurface(animate) {
    const surface = isPageTurn() ? pageTrack : publication;
    surface.style.transition = animate
      ? "transform 160ms cubic-bezier(0.22, 1, 0.36, 1)"
      : "none";
    surface.style.transform = "translate3d(0, 0, 0)";
  }

  function onReaderScroll() {
    publishProgress();
    if (isPageTurn() || isLayoutPending || isPageTransitionActive) {
      lastReaderOffset = forwardOffset();
      return;
    }
    const nextOffset = forwardOffset();
    if (nextOffset > lastReaderOffset + 20) {
      send("ui-hide");
      lastReaderOffset = nextOffset;
      return;
    }
    if (nextOffset < lastReaderOffset - 20) {
      lastReaderOffset = nextOffset;
    }
    publishReaderActivity();
  }

  selectionController = window.KoyomiReaderSelection.create({
    viewport,
    pageTrack,
    canStartSelection: () => !isLayoutPending && !isPageTransitionActive,
    getCurrentPage: () => currentPage,
    getPageCount: () => pageCount,
    getPageSurface: (pageIndex) => pageTrack.querySelector(
      `.reader-page-surface[data-page-index="${pageIndex}"]`
    ),
    getPointPage: selectionPointPage,
    isPageTurn,
    isVerticalFlow,
    mountSelectionPages,
    onActivity: publishReaderActivity,
    onSelectionChange: publishCustomSelection,
    onSelectionInteractionStarted: clearReaderPointerForSelection,
    onSelectionPageCommitted: (pageIndex) => {
      currentPage = pageIndex;
      publishProgress();
    },
    onSelectionPagesCleared: () => {
      if (isPageTurn()) {
        mountPageTrack(currentPage);
        publishProgress();
      }
    }
  });

  scrollNavigation = window.KoyomiReaderScrollNavigation.create({
    viewport,
    publication,
    isEnabled: () => !isPageTurn() && !isLayoutPending,
    isVerticalFlow,
    hasSelection,
    getForwardOffset: forwardOffset,
    getMaximumForwardOffset: maximumForwardOffset,
    onActivity: publishReaderActivity,
    onPullStarted: () => {
      pointerState = null;
    },
    onPreviousChapter: () => send("previous-page"),
    onNextChapter: () => send("next-page")
  });

  viewport.addEventListener("scroll", onReaderScroll, {passive: true});
  viewport.addEventListener("pointerdown", onPointerDown);
  viewport.addEventListener("pointermove", onPointerMove, {passive: false});
  viewport.addEventListener("pointerup", onPointerEnd);
  viewport.addEventListener("pointercancel", (event) => {
    const pointer = pointerState;
    pointerState = null;
    if (
      isPageTurn() &&
      pointer?.dragging &&
      pointer.targetPage !== null &&
      pointer.targetPage !== undefined
    ) {
      settlePageTrack(pointer.targetPage, pointer.direction, false);
    } else if (isPageTurn()) {
      resetPullSurface(true);
    }
    publishReaderActivity(true);
  });
  new ResizeObserver(() => {
    if (!isLayoutPending && publicationKey) {
      selectionController.reset();
      pendingRestore = capturePosition();
      beginLayout();
      return;
    }
    scheduleMeasure();
  }).observe(viewport);
  document.addEventListener("selectionchange", publishNativeSelection);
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
  window.addEventListener("keydown", (event) => {
    if (!isPageTurn() || event.defaultPrevented) return;
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable)
    ) {
      return;
    }
    const next =
      event.key === "PageDown" ||
      event.key === " " ||
      (isVerticalFlow() ? event.key === "ArrowLeft" : event.key === "ArrowRight");
    const previous =
      event.key === "PageUp" ||
      (isVerticalFlow() ? event.key === "ArrowRight" : event.key === "ArrowLeft");
    if (!next && !previous) return;
    event.preventDefault();
    publishReaderActivity(true);
    requestPageTurn(next ? 1 : -1);
  });

  const previousBook = document.getElementById("previous-book");
  previousBook.addEventListener("click", () => {
    if (!isLayoutPending && !hasSelection()) send("previous-page");
  });

  const nextBook = document.getElementById("next-book");
  nextBook.addEventListener("click", () => {
    if (!isLayoutPending && !hasSelection()) send("next-page");
  });

  function setPreviousBook(label) {
    previousBook.hidden = !label;
    previousBook.textContent = label;
    scrollNavigation.setPreviousBook(label);
  }

  function setNextBook(label) {
    nextBook.hidden = !label;
    nextBook.textContent = label;
    scrollNavigation.setNextBook(label);
  }

  window.koyomiReader = {
    setPreviousBook,
    setNextBook,
    applyConfig,
    clearSelection: () => selectionController?.clear(),
    goRelative,
    goToPage,
    preloadPublications,
    setPublication
  };

  scheduleMeasure();
})();
