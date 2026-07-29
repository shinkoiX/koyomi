(() => {
  const viewport = document.getElementById("viewport");
  const publication = document.getElementById("publication");
  const chapterTitle = document.getElementById("chapter-title");
  const chapterBody = document.getElementById("chapter-body");
  const emptyChapter = document.getElementById("empty-chapter");
  let currentPage = 0;
  let pageCount = 1;
  let paragraphCount = 0;
  let lastSelectionMessage = "";
  let pendingMeasure = 0;
  let needsPositionReset = true;
  let layoutStartedAt = performance.now();
  let layoutDuration = 0;
  let isLayoutPending = true;

  function send(message) {
    if (window.KoyomiBridge && typeof window.KoyomiBridge.postMessage === "function") {
      window.KoyomiBridge.postMessage(message);
    }
  }

  function setPublication(title, paragraphs) {
    chapterTitle.textContent = title;
    chapterTitle.hidden = !title;
    chapterBody.replaceChildren();

    paragraphs.forEach((html) => {
      const fragment = document.createElement("div");
      fragment.className = "reader-fragment";
      fragment.innerHTML = html;
      chapterBody.appendChild(fragment);
    });

    paragraphCount = paragraphs.length;
    emptyChapter.hidden = paragraphs.length > 0;
    currentPage = 0;
    needsPositionReset = true;
    beginLayout();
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
    if (needsPositionReset) {
      scrollToPage(0, "auto");
      needsPositionReset = false;
    }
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
    send(`progress|${currentPage}|${pageCount}`);
  }

  function applyConfig(direction, mode) {
    document.body.dataset.direction = direction;
    document.body.dataset.mode = mode;
    currentPage = 0;
    needsPositionReset = true;
    beginLayout();
  }

  function goRelative(delta) {
    const nextPage = Math.min(pageCount - 1, Math.max(0, currentPage + delta));
    currentPage = nextPage;
    scrollToPage(nextPage, "smooth");
    if (isPageTurn()) {
      publishProgress();
    }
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
    )}|${encodeURIComponent(text.slice(0, 600))}`;

    if (message !== lastSelectionMessage) {
      lastSelectionMessage = message;
      send(message);
    }
  }

  viewport.addEventListener("scroll", publishProgress, {passive: true});
  new ResizeObserver(scheduleMeasure).observe(viewport);
  document.addEventListener("selectionchange", publishSelection);
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (link) {
      event.preventDefault();
      send(`blocked|${encodeURIComponent(link.href)}`);
    }
  });

  window.koyomiReader = {
    applyConfig,
    goRelative,
    setPublication
  };

  scheduleMeasure();
})();
