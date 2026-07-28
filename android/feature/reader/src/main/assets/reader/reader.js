(() => {
  const viewport = document.getElementById("viewport");
  const publication = document.getElementById("publication");
  const sampleBody = document.getElementById("sample-body");
  const baseParagraphCount = 72;
  let currentPage = 0;
  let pageCount = 1;
  let stressParagraphCount = baseParagraphCount;
  let lastSelectionMessage = "";
  let pendingMeasure = 0;
  let needsPositionReset = true;
  let layoutStartedAt = performance.now();
  let layoutDuration = 0;
  let isLayoutPending = true;
  let hasOnlinePublication = false;

  const sampleSentences = [
    "The catalogue described a room whose door appeared only in reflections.",
    "Between two maps, a pressed camellia kept the color of late winter.",
    "Every borrowed volume returned with a small new mark in its margin.",
    "The shelves leaned together as though exchanging the ending of a dream.",
    "Outside, rain wrote silver annotations across the empty station platform.",
    "A distant bell counted the hours that no ordinary clock could remember."
  ];

  function send(message) {
    if (window.KoyomiBridge && typeof window.KoyomiBridge.postMessage === "function") {
      window.KoyomiBridge.postMessage(message);
    }
  }

  function buildParagraphs(count) {
    const fragment = document.createDocumentFragment();
    sampleBody.replaceChildren();

    for (let index = 0; index < count; index += 1) {
      const paragraph = document.createElement("p");
      paragraph.textContent = `${index + 1}. ${sampleSentences[index % sampleSentences.length]} ${
        sampleSentences[(index + 2) % sampleSentences.length]
      }`;
      fragment.appendChild(paragraph);
    }

    sampleBody.appendChild(fragment);
  }

  function setPublication(title, author, chapterTitle, paragraphs) {
    hasOnlinePublication = true;
    document.getElementById("book-title").textContent = title;
    document.getElementById("book-author").textContent = author;
    document.getElementById("chapter-title").textContent = chapterTitle;
    sampleBody.replaceChildren();

    paragraphs.forEach((html, index) => {
      const fragment = document.createElement("div");
      fragment.className = "reader-fragment";
      if (index === 0) fragment.classList.add("sample-start");
      if (index === paragraphs.length - 1) fragment.classList.add("sample-end");
      fragment.innerHTML = html;
      sampleBody.appendChild(fragment);
    });

    stressParagraphCount = paragraphs.length;
    currentPage = 0;
    needsPositionReset = true;
    layoutStartedAt = performance.now();
    isLayoutPending = true;
    scheduleMeasure();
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
      `ready|${pageCount}|${layoutDuration}|${stressParagraphCount}|` +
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

  function applyConfig(direction, mode, paragraphCount) {
    layoutStartedAt = performance.now();
    isLayoutPending = true;
    document.body.dataset.direction = direction;
    document.body.dataset.mode = mode;
    const nextCount = hasOnlinePublication
      ? stressParagraphCount
      : Math.max(baseParagraphCount, Number(paragraphCount) || baseParagraphCount);

    if (stressParagraphCount !== nextCount) {
      stressParagraphCount = nextCount;
      buildParagraphs(stressParagraphCount);
    }

    currentPage = 0;
    needsPositionReset = true;
    scheduleMeasure();
  }

  function goRelative(delta) {
    if (!isPageTurn()) {
      const nextPage = Math.min(pageCount - 1, Math.max(0, currentPage + delta));
      scrollToPage(nextPage, "smooth");
      return;
    }

    currentPage = Math.min(pageCount - 1, Math.max(0, currentPage + delta));
    scrollToPage(currentPage, "smooth");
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
    )}|${encodeURIComponent(text.slice(0, 600))}`;

    if (message !== lastSelectionMessage) {
      lastSelectionMessage = message;
      send(message);
    }
  }

  function selectCrossPageSample() {
    const start = document.querySelector(".sample-start").firstChild;
    const end = document.querySelector(".sample-end").firstChild;
    const range = document.createRange();
    range.setStart(start, 0);
    range.setEnd(end, Math.min(40, end.textContent.length));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    publishSelection();
  }

  function testBlockedNavigation() {
    document.querySelector(".external-sample").click();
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
    setPublication,
    selectCrossPageSample,
    testBlockedNavigation
  };

  buildParagraphs(baseParagraphCount);
  scheduleMeasure();
})();
