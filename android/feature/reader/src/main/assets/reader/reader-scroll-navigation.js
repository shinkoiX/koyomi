(() => {
  const CHAPTER_PULL_TRIGGER_PX = 48;
  const CHAPTER_PULL_CANCEL_THRESHOLD_PX = 8;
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
        furthestTouchOffset: null,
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
      const isPositive = isPositivePull(direction);
      const furthestTouchOffset = isPositive
        ? Math.max(gesture.furthestTouchOffset ?? currentTouchOffset, currentTouchOffset)
        : Math.min(gesture.furthestTouchOffset ?? currentTouchOffset, currentTouchOffset);
      gesture.furthestTouchOffset = furthestTouchOffset;
      const rollbackDistance = isPositive
        ? Math.max(furthestTouchOffset - currentTouchOffset, 0)
        : Math.max(currentTouchOffset - furthestTouchOffset, 0);
      if (rollbackDistance >= CHAPTER_PULL_CANCEL_THRESHOLD_PX) {
        releasePull(currentTouchOffset);
        return;
      }

      event.preventDefault();
      const distance = resistedPullDistance(
        rawPullDistance(
          direction,
          gesture.edgeTouchOffset ?? currentTouchOffset,
          currentTouchOffset
        )
      );
      applyPullTransform(direction, distance);
    }

    function startPull(event, direction, currentTouchOffset) {
      event.preventDefault();
      onPullStarted();
      gesture.direction = direction;
      gesture.edgeTouchOffset = currentTouchOffset;
      gesture.furthestTouchOffset = currentTouchOffset;
      applyPullTransform(direction, 0);
    }

    function releasePull(currentTouchOffset) {
      resetPullTransform(false);
      gesture = {
        direction: null,
        edgeTouchOffset: null,
        furthestTouchOffset: null,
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
      const sign = direction === "previous" ? 1 : -1;
      const axis = isVerticalFlow() ? "X" : "Y";
      publication.style.transition = "none";
      publication.style.transform = `translate${axis}(${sign * distance}px)`;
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
      const isReady = distance >= CHAPTER_PULL_TRIGGER_PX;
      const offset = hiddenIndicatorOffset(direction) *
        (1 - distance / CHAPTER_PULL_TRIGGER_PX);
      indicator.root.style.transitionDuration = "0ms";
      indicator.root.style.transform = indicatorTransform(offset);
      indicator.root.setAttribute("aria-hidden", "false");
      indicator.label.textContent = indicatorLabel(direction, isReady);
    }

    function resetIndicatorTransforms(animate) {
      for (const direction of ["previous", "next"]) {
        const indicator = indicators[direction];
        indicator.root.style.transitionDuration = animate ? "160ms" : "0ms";
        indicator.root.style.transform = indicatorTransform(
          hiddenIndicatorOffset(direction)
        );
        indicator.root.setAttribute("aria-hidden", "true");
      }
    }

    function hiddenIndicatorOffset(direction) {
      if (isVerticalFlow()) {
        return direction === "previous"
          ? CHAPTER_PULL_TRIGGER_PX
          : -CHAPTER_PULL_TRIGGER_PX;
      }
      return direction === "previous"
        ? -CHAPTER_PULL_TRIGGER_PX
        : CHAPTER_PULL_TRIGGER_PX;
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
        return isReady ? labels.releasePrevious : labels.pullPrevious;
      }
      return isReady ? labels.releaseNext : labels.pullNext;
    }

    function canNavigate(direction) {
      return direction === "previous"
        ? hasPreviousChapter
        : hasNextChapter;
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
      const label = document.createElement("span");
      label.className = "reader-pull-indicator-label";
      root.appendChild(label);
      viewport.appendChild(root);
      return {label, root};
    };
    return {
      previous: createIndicator("previous"),
      next: createIndicator("next")
    };
  }

  function resistedPullDistance(distance) {
    return Math.min(
      distance * PULL_RESISTANCE_FACTOR,
      CHAPTER_PULL_TRIGGER_PX
    );
  }

  function emptyGesture() {
    return {
      direction: null,
      edgeTouchOffset: null,
      furthestTouchOffset: null,
      latestTouchOffset: null,
      startTouchOffset: null
    };
  }

  window.KoyomiReaderScrollNavigation = {create};
})();
