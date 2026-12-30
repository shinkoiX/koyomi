(() => {
  const CHAPTER_PULL_TRIGGER_PX = 48;
  const CHAPTER_PULL_INDICATOR_WIDTH_PX = 208;
  const CHAPTER_PULL_INDICATOR_HEIGHT_PX = 88;
  const EDGE_TOLERANCE_PX = 2;
  const PULL_RESISTANCE_FACTOR = 0.78;

  function create({
    viewport,
    publication,
    isEnabled,
    isVerticalFlow,
    hasSelection,
    getForwardOffset,
    getMaximumForwardOffset,
    onActivity,
    onPullStarted,
    onPreviousChapter,
    onNextChapter
  }) {
    let gesture = emptyGesture();
    let labels = null;
    let hasPreviousChapter = false;
    let hasNextChapter = false;
    let previousBook = "";
    let nextBook = "";
    const indicators = createPullIndicators(viewport);

    function onTouchStart(event) {
      if (
        !isEnabled() ||
        labels === null ||
        event.touches.length !== 1 ||
        hasSelection()
      ) {
        reset(false);
        return;
      }
      const touchOffset = axisOffset(event.touches[0]);
      gesture = {
        direction: null,
        edgeTouchOffset: null,
        latestTouchOffset: touchOffset,
        startTouchOffset: touchOffset
      };
      onActivity(true);
    }

    function onTouchMove(event) {
      const touch = event.touches[0];
      if (
        !isEnabled() ||
        !touch ||
        gesture.startTouchOffset === null ||
        hasSelection()
      ) {
        return;
      }

      onActivity(false);
      const currentTouchOffset = axisOffset(touch);
      gesture.latestTouchOffset = currentTouchOffset;
      if (gesture.direction !== null) {
        updateActivePull(event, currentTouchOffset);
        return;
      }

      const distanceFromStart = currentTouchOffset - gesture.startTouchOffset;
      if (isAtPreviousEdge() && isPreviousPull(distanceFromStart)) {
        startPull(event, "previous", currentTouchOffset);
        return;
      }
      if (isAtNextEdge() && isNextPull(distanceFromStart)) {
        startPull(event, "next", currentTouchOffset);
      }
    }

    function onTouchEnd() {
      if (!isEnabled() || hasSelection()) {
        reset(true);
        return;
      }

      const {direction, edgeTouchOffset, latestTouchOffset} = gesture;
      if (
        direction === null ||
        edgeTouchOffset === null ||
        latestTouchOffset === null
      ) {
        reset(true);
        return;
      }

      const pullDistance = resistedPullDistance(
        rawPullDistance(direction, edgeTouchOffset, latestTouchOffset)
      );
      const shouldNavigate = canNavigate(direction) &&
        pullDistance >= CHAPTER_PULL_TRIGGER_PX;
      reset(!shouldNavigate);
      if (!shouldNavigate) {
        return;
      }
      onActivity(true);
      if (direction === "previous") {
        onPreviousChapter();
      } else {
        onNextChapter();
      }
    }

    function updateActivePull(event, currentTouchOffset) {
      const direction = gesture.direction;
      const rawDistance = rawPullDistance(direction, gesture.edgeTouchOffset, currentTouchOffset);
      if (rawDistance === 0) {
        releasePull(currentTouchOffset);
        return;
      }

      event.preventDefault();
      const distance = resistedPullDistance(rawDistance);
      applyPullTransform(direction, distance);
    }

    function startPull(event, direction, currentTouchOffset) {
      event.preventDefault();
      onPullStarted();
      gesture.direction = direction;
      gesture.edgeTouchOffset = currentTouchOffset;
      applyPullTransform(direction, 0);
    }

    function releasePull(currentTouchOffset) {
      resetPullTransform(false);
      gesture = {
        direction: null,
        edgeTouchOffset: null,
        latestTouchOffset: currentTouchOffset,
        startTouchOffset: currentTouchOffset
      };
    }

    function reset(animate) {
      const hadActivePull = gesture.direction !== null;
      gesture = emptyGesture();
      if (hadActivePull) {
        resetPullTransform(animate);
      } else {
        resetIndicatorTransforms(false);
      }
    }

    function applyPullTransform(direction, distance) {
      const sign = isPositivePull(direction) ? 1 : -1;
      const axis = isVerticalFlow() ? "X" : "Y";
      const offsetDistance = Math.min(distance, CHAPTER_PULL_TRIGGER_PX);
      const contentDistance = isVerticalFlow()
        ? CHAPTER_PULL_INDICATOR_WIDTH_PX * offsetDistance / CHAPTER_PULL_TRIGGER_PX
        : offsetDistance;
      publication.style.transition = "none";
      publication.style.transform = `translate${axis}(${sign * contentDistance}px)`;
      applyIndicatorTransform(direction, distance);
    }

    function resetPullTransform(animate) {
      publication.style.transition = animate
        ? "transform 160ms cubic-bezier(0.22, 1, 0.36, 1)"
        : "none";
      publication.style.transform = "translate3d(0, 0, 0)";
      resetIndicatorTransforms(animate);
    }

    function applyIndicatorTransform(direction, distance) {
      const indicator = indicators[direction];
      const isReady = canNavigate(direction) && distance >= CHAPTER_PULL_TRIGGER_PX;
      const progress = Math.min(distance / CHAPTER_PULL_TRIGGER_PX, 1);
      const offset = hiddenIndicatorOffset(direction) *
        (1 - progress);
      indicator.root.style.transitionDuration = "0ms";
      indicator.root.style.transform = indicatorTransform(offset);
      indicator.root.setAttribute("aria-hidden", String(distance === 0));
      indicator.root.setAttribute("aria-label", indicatorLabel(direction, isReady));
      indicator.root.dataset.ready = String(isReady);
      indicator.root.dataset.boundary = String(!canNavigate(direction));
      indicator.root.style.setProperty("--reader-pull-scale", String(1 + progress * 0.1));
      indicator.label.textContent = indicatorLabel(direction, isReady);
      indicator.progress.style.strokeDashoffset = String(
        100 * (1 - (canNavigate(direction) ? progress : 0))
      );
    }

    function resetIndicatorTransforms(animate) {
      for (const direction of ["previous", "next"]) {
        const indicator = indicators[direction];
        indicator.root.style.transitionDuration = animate ? "160ms" : "0ms";
        indicator.root.style.transform = indicatorTransform(
          hiddenIndicatorOffset(direction)
        );
        indicator.root.setAttribute("aria-hidden", "true");
        indicator.root.dataset.ready = "false";
        indicator.root.dataset.boundary = "false";
        indicator.root.style.setProperty("--reader-pull-scale", "1");
        indicator.progress.style.strokeDashoffset = "100";
      }
    }

    function hiddenIndicatorOffset(direction) {
      if (isVerticalFlow()) {
        return direction === "previous"
          ? CHAPTER_PULL_INDICATOR_WIDTH_PX
          : -CHAPTER_PULL_INDICATOR_WIDTH_PX;
      }
      return direction === "previous"
        ? -CHAPTER_PULL_INDICATOR_HEIGHT_PX
        : CHAPTER_PULL_INDICATOR_HEIGHT_PX;
    }

    function indicatorTransform(offset) {
      return `translate${isVerticalFlow() ? "X" : "Y"}(${offset}px)`;
    }

    function indicatorLabel(direction, isReady) {
      if (!canNavigate(direction)) {
        return direction === "previous"
          ? labels.firstChapter
          : labels.lastChapter;
      }
      if (direction === "previous") {
        if (previousBook && !hasPreviousChapter) return previousBook;
        return isReady ? labels.releasePrevious : labels.pullPrevious;
      }
      if (nextBook && !hasNextChapter) return nextBook;
      return isReady ? labels.releaseNext : labels.pullNext;
    }

    function canNavigate(direction) {
      return direction === "previous"
        ? hasPreviousChapter || !!previousBook
        : hasNextChapter || !!nextBook;
    }

    function axisOffset(touch) {
      return isVerticalFlow() ? touch.clientX : touch.clientY;
    }

    function isAtPreviousEdge() {
      return getForwardOffset() <= EDGE_TOLERANCE_PX;
    }

    function isAtNextEdge() {
      return getForwardOffset() >=
        getMaximumForwardOffset() - EDGE_TOLERANCE_PX;
    }

    function isPreviousPull(distanceFromStart) {
      return isVerticalFlow() ? distanceFromStart < 0 : distanceFromStart > 0;
    }

    function isNextPull(distanceFromStart) {
      return isVerticalFlow() ? distanceFromStart > 0 : distanceFromStart < 0;
    }

    function isPositivePull(direction) {
      return isVerticalFlow() ? direction === "next" : direction === "previous";
    }

    function rawPullDistance(direction, edgeTouchOffset, latestTouchOffset) {
      return isPositivePull(direction)
        ? Math.max(latestTouchOffset - edgeTouchOffset, 0)
        : Math.max(edgeTouchOffset - latestTouchOffset, 0);
    }

    viewport.addEventListener("touchstart", onTouchStart, {passive: true});
    viewport.addEventListener("touchmove", onTouchMove, {passive: false});
    viewport.addEventListener("touchend", onTouchEnd, {passive: true});
    viewport.addEventListener("touchcancel", () => reset(true), {passive: true});

    resetIndicatorTransforms(false);
    return {
      reset,
      setAvailability: (previous, next) => {
        hasPreviousChapter = previous;
        hasNextChapter = next;
      },
      setPreviousBook: (label) => { previousBook = label; },
      setNextBook: (label) => { nextBook = label; },
      setLabels: (nextLabels) => {
        labels = nextLabels;
      }
    };
  }

  function createPullIndicators(viewport) {
    const createIndicator = (direction) => {
      const root = document.createElement("div");
      root.className =
        `reader-pull-indicator reader-pull-indicator-${direction}`;
      root.setAttribute("aria-hidden", "true");
      root.setAttribute("role", "status");
      root.dataset.ready = "false";
      root.dataset.boundary = "false";
      const icon = document.createElement("div");
      icon.classList.add("reader-pull-icon");
      root.appendChild(icon);
      const svgNamespace = "http://www.w3.org/2000/svg";
      const ring = document.createElementNS(svgNamespace, "svg");
      ring.setAttribute("aria-hidden", "true");
      ring.setAttribute("viewBox", "0 0 48 48");
      ring.classList.add("reader-pull-ring");
      const circles = ["track", "progress"].map((part) => {
        const circle = document.createElementNS(svgNamespace, "circle");
        circle.classList.add(`reader-pull-${part}`);
        circle.setAttribute("cx", "24");
        circle.setAttribute("cy", "24");
        circle.setAttribute("r", "20");
        circle.setAttribute("pathLength", "100");
        ring.appendChild(circle);
        return circle;
      });
      icon.appendChild(ring);
      const arrow = document.createElementNS(svgNamespace, "svg");
      arrow.setAttribute("aria-hidden", "true");
      arrow.setAttribute("viewBox", "0 0 24 24");
      arrow.classList.add("reader-pull-arrow");
      const arrowBackground = document.createElementNS(svgNamespace, "circle");
      arrowBackground.setAttribute("cx", "12");
      arrowBackground.setAttribute("cy", "12");
      arrowBackground.setAttribute("r", "12");
      arrowBackground.setAttribute("fill", "currentColor");
      arrow.appendChild(arrowBackground);
      const arrowPath = document.createElementNS(svgNamespace, "path");
      arrowPath.setAttribute("d", "M12 6v12m-6-6 6-6 6 6");
      arrow.appendChild(arrowPath);
      icon.appendChild(arrow);
      const boundary = document.createElementNS(svgNamespace, "svg");
      boundary.setAttribute("aria-hidden", "true");
      boundary.setAttribute("viewBox", "0 0 24 24");
      boundary.classList.add("reader-pull-boundary");
      const boundaryBackground = document.createElementNS(svgNamespace, "circle");
      boundaryBackground.setAttribute("cx", "12");
      boundaryBackground.setAttribute("cy", "12");
      boundaryBackground.setAttribute("r", "12");
      boundaryBackground.setAttribute("fill", "currentColor");
      boundaryBackground.setAttribute("opacity", "0.12");
      boundary.appendChild(boundaryBackground);
      const boundaryPath = document.createElementNS(svgNamespace, "path");
      boundaryPath.setAttribute("d", "M7 12h10");
      boundary.appendChild(boundaryPath);
      icon.appendChild(boundary);
      const label = document.createElement("span");
      label.classList.add("reader-pull-label");
      root.appendChild(label);
      viewport.appendChild(root);
      return {label, progress: circles[1], root};
    };
    return {
      previous: createIndicator("previous"),
      next: createIndicator("next")
    };
  }

  function resistedPullDistance(distance) {
    return distance * PULL_RESISTANCE_FACTOR;
  }

  function emptyGesture() {
    return {
      direction: null,
      edgeTouchOffset: null,
      latestTouchOffset: null,
      startTouchOffset: null
    };
  }

  window.KoyomiReaderScrollNavigation = {create};
})();
