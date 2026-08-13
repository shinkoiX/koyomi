(() => {
  const LONG_PRESS_MS = 450;
  const MOVEMENT_LIMIT_PX = 10;
  const SCROLL_ZONE_RATIO = 0.32;
  const MAX_SCROLL_PX_PER_SECOND = 720;
  const PAGE_PRELOAD_RATIO = 0.65;
  const SETTLE_MS = 240;
  const dom = window.KoyomiReaderSelectionDom;

  function create(options) {
    const selectionOverlay = window.KoyomiReaderSelectionOverlay.create();
    const { anchorHandle, element: overlay, focusHandle } = selectionOverlay;
    document.body.appendChild(overlay);

    let points = null;
    let phase = "idle";
    let candidate = null;
    let dismissPointer = null;
    let activePointer = null;
    let longPressTimer = 0;
    let autoScrollFrame = 0;
    let autoScrollStartedAt = 0;
    let lastExtendAt = 0;
    let settleFrame = 0;
    let selectionStack = null;
    let suppressNextClick = false;

    function isActive() {
      if (!points) return false;
      return Boolean(dom.orderedRange(points.anchor, points.focus).range.toString().trim());
    }

    function stopLongPress() {
      clearTimeout(longPressTimer);
      longPressTimer = 0;
    }

    function clear(restorePagination = true) {
      stopLongPress();
      stopAutoScroll();
      cancelAnimationFrame(settleFrame);
      settleFrame = 0;
      const targetPage = restorePagination && selectionStack
        ? selectionStackTargetPage()
        : null;
      candidate = null;
      dismissPointer = null;
      releaseActivePointer();
      points = null;
      phase = "idle";
      selectionOverlay.clear();
      document.body.dataset.readerTouchSelectionActive = "false";
      document.getSelection()?.removeAllRanges();
      if (selectionStack) {
        if (targetPage === null) {
          selectionStack = null;
          options.onSelectionPagesCleared();
        } else {
          settleSelectionStack(targetPage);
        }
      }
      options.onSelectionChange(null);
    }

    function publish() {
      if (!points) return;
      const geometry = dom.selectionGeometry(points.anchor, points.focus);
      if (!geometry || !geometry.range.toString().trim()) {
        clear();
        return;
      }
      renderGeometry(geometry);
      document.body.dataset.readerTouchSelectionActive = "true";
      options.onSelectionChange({
        anchor: points.anchor,
        focus: points.focus,
        focusRect: geometry.focusRect,
        range: geometry.range
      });
    }

    function renderGeometry(geometry) {
      const handlesDisabled = phase === "dragging" || phase === "selecting";
      selectionOverlay.render(geometry, handlesDisabled);
    }

    function refreshGeometry() {
      if (!points) return;
      const geometry = dom.selectionGeometry(points.anchor, points.focus);
      if (geometry) renderGeometry(geometry);
    }

    function extendFocusAtPoint(x, y) {
      if (!points) return false;
      const point = dom.caretPoint(options.viewport, x, y);
      if (!point || dom.comparePoints(points.anchor, point) === 0) return false;
      points = { ...points, focus: point };
      publish();
      return true;
    }

    function startHandleDrag(kind, event) {
      if (event.pointerType === "mouse" || !points) return;
      if (kind === "anchor") {
        points = { anchor: points.focus, focus: points.anchor };
      }
      activePointer = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY
      };
      phase = "dragging";
      event.currentTarget.setPointerCapture(event.pointerId);
      publish();
      event.preventDefault();
      event.stopPropagation();
    }

    function onPointerDown(event) {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("[data-reader-selection-ui='true']")) return;
      if (event.pointerType === "mouse") {
        document.body.dataset.readerSelectionInput = "mouse";
        if (isActive()) clear();
        return;
      }
      if (event.pointerType !== "touch" && event.pointerType !== "pen") return;
      document.body.dataset.readerSelectionInput = "touch";
      document.getSelection()?.removeAllRanges();

      if (isActive()) {
        dismissPointer = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY
        };
        event.preventDefault();
        event.stopPropagation();
        return;
      }

      const content = target?.closest(".reader-content");
      if (
        !content ||
        !options.viewport.contains(content) ||
        !options.canStartSelection()
      ) {
        return;
      }
      stopLongPress();
      phase = "pressing";
      candidate = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY
      };
      longPressTimer = window.setTimeout(() => {
        longPressTimer = 0;
        if (!candidate) return;
        const selection = dom.wordSelectionAtPoint(
          options.viewport,
          candidate.x,
          candidate.y
        );
        if (!selection) {
          candidate = null;
          phase = "idle";
          return;
        }
        points = selection;
        activePointer = { ...candidate };
        options.viewport.setPointerCapture(candidate.id);
        candidate = null;
        phase = "selecting";
        options.onSelectionInteractionStarted();
        options.onActivity();
        publish();
      }, LONG_PRESS_MS);
    }

    function onPointerMove(event) {
      if (dismissPointer?.id === event.pointerId) {
        if (pointerDistance(dismissPointer, event) > MOVEMENT_LIMIT_PX) {
          clear();
        }
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (candidate?.id === event.pointerId) {
        if (pointerDistance(candidate, event) > MOVEMENT_LIMIT_PX) {
          stopLongPress();
          candidate = null;
          phase = "idle";
        }
        return;
      }
      if (!activePointer || activePointer.id !== event.pointerId) return;
      activePointer.x = event.clientX;
      activePointer.y = event.clientY;
      extendFocusAtPoint(event.clientX, event.clientY);
      updateCrossPageSelection();
      event.preventDefault();
      event.stopPropagation();
    }

    function onPointerEnd(event) {
      if (dismissPointer?.id === event.pointerId) {
        clear();
        suppressNextClick = true;
        setTimeout(() => {
          suppressNextClick = false;
        });
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (candidate?.id === event.pointerId) {
        stopLongPress();
        candidate = null;
        phase = "idle";
        return;
      }
      if (!activePointer || activePointer.id !== event.pointerId) return;
      if (event.type === "pointerup") {
        extendFocusAtPoint(event.clientX, event.clientY);
      }
      releaseActivePointer();
      stopAutoScroll();
      phase = isActive() ? "selected" : "idle";
      if (isActive()) {
        publish();
      } else {
        clear();
      }
      event.preventDefault();
      event.stopPropagation();
    }

    function updateCrossPageSelection() {
      if (!options.isPageTurn() || !activePointer || !isActive()) return;
      const intent = scrollIntent();
      if (!selectionStack) {
        const currentPage = options.getCurrentPage();
        const page = options.getPageSurface(currentPage);
        const lastPoint = page ? dom.lastTextCharacterPoint(page) : null;
        if (
          intent.direction !== 1 ||
          !lastPoint ||
          dom.comparePoints(points.focus, lastPoint) < 0 ||
          currentPage + 1 >= options.getPageCount()
        ) {
          return;
        }
        selectionStack = {
          focusPage: currentPage,
          mountedThrough: currentPage + 1,
          offset: 0,
          origin: currentPage
        };
        options.mountSelectionPages(
          selectionStack.origin,
          selectionStack.mountedThrough
        );
        setTrackOffset(0);
        requestAnimationFrame(refreshGeometry);
      }
      if (intent.direction === 0) stopAutoScroll();
      else startAutoScroll();
    }

    function scrollIntent() {
      const rect = options.viewport.getBoundingClientRect();
      if (options.isVerticalFlow()) {
        const zone = rect.width * SCROLL_ZONE_RATIO;
        if (activePointer.x < rect.left + zone) {
          return {
            direction: 1,
            intensity: clamp((rect.left + zone - activePointer.x) / zone)
          };
        }
        if (activePointer.x > rect.right - zone) {
          return {
            direction: -1,
            intensity: clamp((activePointer.x - rect.right + zone) / zone)
          };
        }
      } else {
        const zone = rect.height * SCROLL_ZONE_RATIO;
        if (activePointer.y < rect.top + zone) {
          return {
            direction: -1,
            intensity: clamp((rect.top + zone - activePointer.y) / zone)
          };
        }
        if (activePointer.y > rect.bottom - zone) {
          return {
            direction: 1,
            intensity: clamp((activePointer.y - rect.bottom + zone) / zone)
          };
        }
      }
      return { direction: 0, intensity: 0 };
    }

    function startAutoScroll() {
      if (!autoScrollFrame) autoScrollFrame = requestAnimationFrame(runAutoScroll);
    }

    function stopAutoScroll() {
      cancelAnimationFrame(autoScrollFrame);
      autoScrollFrame = 0;
      autoScrollStartedAt = 0;
      lastExtendAt = 0;
    }

    function runAutoScroll(timestamp) {
      autoScrollFrame = 0;
      if (!activePointer || !selectionStack || !isActive()) return;
      const intent = scrollIntent();
      if (intent.direction === 0) {
        autoScrollStartedAt = 0;
        return;
      }
      const elapsed = autoScrollStartedAt
        ? Math.min((timestamp - autoScrollStartedAt) / 1000, 0.05)
        : 0;
      autoScrollStartedAt = timestamp;
      const maximum = trackMaximumOffset();
      const extent = trackPageExtent();
      const remaining = maximum - selectionStack.offset;
      if (
        intent.direction === 1 &&
        remaining <= extent * PAGE_PRELOAD_RATIO &&
        selectionStack.mountedThrough + 1 < options.getPageCount()
      ) {
        selectionStack.mountedThrough += 1;
        options.mountSelectionPages(
          selectionStack.origin,
          selectionStack.mountedThrough
        );
      }
      setTrackOffset(
        selectionStack.offset +
          intent.direction * MAX_SCROLL_PX_PER_SECOND * intent.intensity * elapsed
      );
      if (timestamp - lastExtendAt >= 32) {
        extendAcrossPageEdge(intent.direction);
        selectionStack.focusPage =
          options.getPointPage(points.focus) ?? selectionStack.focusPage;
        lastExtendAt = timestamp;
      } else {
        refreshGeometry();
      }
      autoScrollFrame = requestAnimationFrame(runAutoScroll);
    }

    function extendAcrossPageEdge(direction) {
      const rect = options.viewport.getBoundingClientRect();
      const x = options.isVerticalFlow()
        ? Math.min(Math.max(activePointer.x, rect.left + 4), rect.right - 4)
        : activePointer.x;
      const y = options.isVerticalFlow()
        ? activePointer.y
        : Math.min(Math.max(activePointer.y, rect.top + 4), rect.bottom - 4);
      for (let offset = 0; offset <= 96; offset += 8) {
        const candidateX = options.isVerticalFlow()
          ? x + offset * direction
          : x;
        const candidateY = options.isVerticalFlow()
          ? y
          : y - offset * direction;
        if (extendFocusAtPoint(candidateX, candidateY)) return;
      }
    }

    function selectionStackTargetPage() {
      return Math.min(
        Math.max(
          options.getPointPage(points?.focus) ?? selectionStack.focusPage,
          selectionStack.origin
        ),
        selectionStack.mountedThrough
      );
    }

    function settleSelectionStack(targetPage) {
      if (!selectionStack) return;
      const start = selectionStack.offset;
      const target = (targetPage - selectionStack.origin) * trackPageExtent();
      const startedAt = performance.now();
      cancelAnimationFrame(settleFrame);
      const step = (timestamp) => {
        const progress = clamp((timestamp - startedAt) / SETTLE_MS);
        const eased = 1 - Math.pow(1 - progress, 3);
        setTrackOffset(start + (target - start) * eased);
        refreshGeometry();
        if (progress < 1) {
          settleFrame = requestAnimationFrame(step);
        } else {
          settleFrame = 0;
          selectionStack.focusPage = targetPage;
          options.onSelectionPageCommitted(targetPage);
          selectionStack = null;
          options.onSelectionPagesCleared();
        }
      };
      settleFrame = requestAnimationFrame(step);
    }

    function trackMaximumOffset() {
      return options.isVerticalFlow()
        ? options.pageTrack.scrollWidth - options.pageTrack.clientWidth
        : options.pageTrack.scrollHeight - options.pageTrack.clientHeight;
    }

    function trackPageExtent() {
      return options.isVerticalFlow()
        ? options.pageTrack.clientWidth
        : options.pageTrack.clientHeight;
    }

    function setTrackOffset(offset) {
      const next = Math.min(Math.max(offset, 0), trackMaximumOffset());
      selectionStack.offset = next;
      if (options.isVerticalFlow()) options.pageTrack.scrollLeft = -next;
      else options.pageTrack.scrollTop = next;
    }

    function onViewportScroll() {
      if (isActive() && !activePointer && !selectionStack) clear();
    }

    function onClick(event) {
      if (!suppressNextClick) return;
      suppressNextClick = false;
      event.preventDefault();
      event.stopPropagation();
    }

    function releaseActivePointer() {
      if (!activePointer) return;
      const pointerId = activePointer.id;
      for (const element of [options.viewport, anchorHandle, focusHandle]) {
        if (element.hasPointerCapture(pointerId)) {
          element.releasePointerCapture(pointerId);
        }
      }
      activePointer = null;
    }

    anchorHandle.addEventListener("pointerdown", (event) =>
      startHandleDrag("anchor", event)
    );
    focusHandle.addEventListener("pointerdown", (event) =>
      startHandleDrag("focus", event)
    );
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointermove", onPointerMove, true);
    document.addEventListener("pointerup", onPointerEnd, true);
    document.addEventListener("pointercancel", onPointerEnd, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("contextmenu", preventTouchSelectionUi, true);
    document.addEventListener("selectstart", preventTouchSelectionUi, true);
    options.viewport.addEventListener("scroll", onViewportScroll, {
      passive: true
    });

    return {
      clear,
      hasSelection: isActive,
      isCustomActive: isActive,
      reset: () => clear(false)
    };

    function preventTouchSelectionUi(event) {
      if (
        document.body.dataset.readerSelectionInput === "touch" &&
        event.target instanceof Element &&
        event.target.closest(".reader-content")
      ) {
        event.preventDefault();
      }
    }
  }

  function pointerDistance(pointer, event) {
    return Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y);
  }

  function clamp(value) {
    return Math.min(Math.max(value, 0), 1);
  }

  window.KoyomiReaderSelection = { create };
})();
