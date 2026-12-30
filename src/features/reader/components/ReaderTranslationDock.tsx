import {useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent} from 'react';

import {AlertCircle, Check, Languages} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {
  clampReaderTranslationRailTop,
  formatReaderTranslationBookmarkMeta,
  formatReaderTranslationTaskStatus,
  type ReaderTranslationFlight,
  type ReaderTranslationTask,
  type ReaderTranslationTaskStatus,
} from '@/features/reader/models/readerTranslationTasks';
import {messages} from '@/i18n';

interface ReaderTranslationDockProps {
  flights: ReaderTranslationFlight[];
  isDialogOpen: boolean;
  isTopChromeVisible?: boolean;
  nowMs: number;
  onCompleteFlight: (flightId: string) => void;
  onOpenTask: (taskId: string) => void;
  tasks: ReaderTranslationTask[];
}

interface RailDragState {
  hasDragged: boolean;
  pointerId: number;
  startTop: number;
  startY: number;
}

const statusLabels = {
  failedShort: messages.reader.selection.translationFailedShort,
  readyShort: messages.reader.selection.translationReadyShort,
  thinkingLoading: messages.reader.selection.translationThinkingLoading,
  translatingLoading: messages.reader.selection.translationLoading,
};

const dragThresholdPx = 6;

export function ReaderTranslationDock({
  flights,
  isDialogOpen,
  isTopChromeVisible = false,
  nowMs,
  onCompleteFlight,
  onOpenTask,
  tasks,
}: ReaderTranslationDockProps) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<RailDragState | null>(null);
  const isTopChromeVisibleRef = useRef(isTopChromeVisible);
  const suppressClickRef = useRef(false);
  const [railTopPx, setRailTopPx] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const hasCustomRailTop = railTopPx !== null;
  const activeFlightTaskIds = new Set(flights.map((flight) => flight.taskId));

  isTopChromeVisibleRef.current = isTopChromeVisible;

  useEffect(() => {
    if (!hasCustomRailTop) {
      return;
    }

    const reclamp = () => {
      const railHeight = railRef.current?.getBoundingClientRect().height ?? 0;
      const minTop = getRailMinTop(isTopChromeVisible);
      setRailTopPx((current) => (
        current === null
          ? null
          : clampReaderTranslationRailTop(current, railHeight, window.innerHeight, minTop)
      ));
    };

    reclamp();
    window.addEventListener('resize', reclamp);
    return () => {
      window.removeEventListener('resize', reclamp);
    };
  }, [hasCustomRailTop, isTopChromeVisible, tasks.length]);

  const detachWindowDragListenersRef = useRef<(() => void) | null>(null);

  const stopWindowDragListeners = useCallback(() => {
    detachWindowDragListenersRef.current?.();
    detachWindowDragListenersRef.current = null;
  }, []);

  useEffect(() => stopWindowDragListeners, [stopWindowDragListeners]);

  if (tasks.length === 0 && flights.length === 0) {
    return null;
  }

  function handleBookmarkPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    event.stopPropagation();

    if (event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }

    stopWindowDragListeners();
    const currentTop = railRef.current?.getBoundingClientRect().top
      ?? getDefaultRailTop(isTopChromeVisibleRef.current);
    dragStateRef.current = {
      hasDragged: false,
      pointerId: event.pointerId,
      startTop: currentTop,
      startY: event.clientY,
    };

    const handleWindowPointerMove = (moveEvent: PointerEvent) => {
      const drag = dragStateRef.current;

      if (!drag || drag.pointerId !== moveEvent.pointerId) {
        return;
      }

      const deltaY = moveEvent.clientY - drag.startY;

      if (!drag.hasDragged && Math.abs(deltaY) < dragThresholdPx) {
        return;
      }

      if (!drag.hasDragged) {
        drag.hasDragged = true;
        suppressClickRef.current = true;
        setIsDragging(true);
      }

      if (moveEvent.cancelable) {
        moveEvent.preventDefault();
      }

      const railHeight = railRef.current?.getBoundingClientRect().height ?? 0;
      const minTop = getRailMinTop(isTopChromeVisibleRef.current);
      setRailTopPx(
        clampReaderTranslationRailTop(drag.startTop + deltaY, railHeight, window.innerHeight, minTop),
      );
    };

    const handleWindowPointerEnd = (endEvent: PointerEvent) => {
      const drag = dragStateRef.current;

      if (!drag || drag.pointerId !== endEvent.pointerId) {
        return;
      }

      const hadDragged = drag.hasDragged;
      dragStateRef.current = null;
      stopWindowDragListeners();
      setIsDragging(false);

      if (hadDragged) {
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
    };

    window.addEventListener('pointermove', handleWindowPointerMove, {passive: false});
    window.addEventListener('pointerup', handleWindowPointerEnd);
    window.addEventListener('pointercancel', handleWindowPointerEnd);
    detachWindowDragListenersRef.current = () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerEnd);
      window.removeEventListener('pointercancel', handleWindowPointerEnd);
    };
  }

  return (
    <>
      <AnimatePresence>
        {flights.map((flight) => {
          const slotIndex = Math.max(0, tasks.findIndex((task) => task.id === flight.taskId));
          const destination = resolveFlightDestination(
            railRef.current,
            railTopPx,
            slotIndex,
            isTopChromeVisible,
          );
          const midX = flight.fromX + (destination.x - flight.fromX) * 0.56;
          const midY = Math.max(24, Math.min(flight.fromY, destination.y) - 36);

          return (
            <motion.div
              key={flight.id}
              animate={{
                opacity: [1, 1, 0],
                scale: [1.05, 0.92, 0.62],
                x: [flight.fromX - 18, midX - 18, destination.x - 18],
                y: [flight.fromY - 18, midY - 18, destination.y - 18],
              }}
              aria-hidden="true"
              className="reader-translation-flight flex h-9 w-9 items-center justify-center rounded-full border border-border-strong bg-surface text-accent shadow-md"
              data-reader-translation-flight="true"
              exit={{opacity: 0}}
              initial={{
                opacity: 1,
                scale: 1.05,
                x: flight.fromX - 18,
                y: flight.fromY - 18,
              }}
              onAnimationComplete={() => onCompleteFlight(flight.id)}
              transition={{
                duration: 0.44,
                ease: [0.22, 1, 0.36, 1],
                times: [0, 0.55, 1],
              }}
            >
              <Languages className="h-4 w-4" />
            </motion.div>
          );
        })}
      </AnimatePresence>

      {!isDialogOpen && tasks.length > 0 ? (
        <div
          ref={railRef}
          className="reader-translation-bookmark-rail"
          data-dragging={isDragging ? 'true' : 'false'}
          data-reader-translation-dock="true"
          data-reader-translation-ui="true"
          data-top-chrome-visible={isTopChromeVisible ? 'true' : 'false'}
          onClickCapture={(event) => {
            if (suppressClickRef.current) {
              event.preventDefault();
              event.stopPropagation();
              suppressClickRef.current = false;
            }
          }}
          style={railTopPx !== null ? {top: `${railTopPx}px`} : undefined}
        >
          <AnimatePresence initial={false}>
            {tasks.map((task) => {
              const statusText = formatReaderTranslationTaskStatus(task, nowMs, statusLabels);
              const metaText = formatReaderTranslationBookmarkMeta(
                task,
                nowMs,
                statusLabels.failedShort,
              );
              const hasFlight = activeFlightTaskIds.has(task.id);
              const accessibleLabel = statusText ? `${task.label} · ${statusText}` : task.label;

              return (
                <motion.button
                  key={task.id}
                  animate={{opacity: 1, x: 0}}
                  aria-label={accessibleLabel}
                  className={`reader-translation-bookmark border bg-surface/95 text-left shadow-sm backdrop-blur-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${getBookmarkBorderClass(task.status)}`}
                  data-reader-translation-bookmark={task.id}
                  data-reader-translation-status={task.status}
                  data-reader-translation-ui="true"
                  exit={{opacity: 0, x: 24}}
                  initial={{opacity: 0, x: 28}}
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpenTask(task.id);
                  }}
                  onContextMenu={(event) => event.stopPropagation()}
                  onPointerDown={handleBookmarkPointerDown}
                  transition={{
                    delay: hasFlight ? 0.24 : 0,
                    duration: 0.22,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  type="button"
                >
                  <span className="shrink-0">
                    <TranslationStatusGlyph tone={task.status} />
                  </span>
                  <span className="reader-translation-bookmark-label text-xs font-medium text-fg-primary">
                    {task.label}
                  </span>
                  {metaText ? (
                    <span className={`reader-translation-bookmark-meta text-xs ${getStatusTextClass(task.status)}`}>
                      <span
                        aria-hidden="true"
                        className="h-1 w-1 shrink-0 rounded-full bg-border-strong"
                      />
                      <span>{metaText}</span>
                    </span>
                  ) : null}
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>
      ) : null}
    </>
  );
}

export function TranslationStatusGlyph({tone}: {tone: ReaderTranslationTaskStatus}) {
  if (tone === 'streaming') {
    return (
      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent-soft">
        <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
      </span>
    );
  }

  if (tone === 'ready') {
    return (
      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
        <Check className="h-3 w-3" />
      </span>
    );
  }

  if (tone === 'error') {
    return <AlertCircle className="h-4 w-4 shrink-0 text-danger" />;
  }

  return <span className="inline-flex h-2 w-2 shrink-0 rounded-full bg-fg-tertiary" />;
}

function getRailMinTop(isTopChromeVisible: boolean) {
  if (window.innerWidth >= 768) {
    return 12;
  }

  return isTopChromeVisible ? 76 : 12;
}

function getDefaultRailTop(isTopChromeVisible: boolean) {
  if (window.innerWidth >= 768) {
    return 24;
  }

  return isTopChromeVisible ? 76 : 16;
}

function resolveFlightDestination(
  railElement: HTMLDivElement | null,
  railTopPx: number | null,
  slotIndex: number,
  isTopChromeVisible: boolean,
) {
  const isDesktop = window.innerWidth >= 768;
  const rowPitchPx = isDesktop ? 44 : 38;
  const railTop = railTopPx
    ?? (railElement ? railElement.getBoundingClientRect().top : getDefaultRailTop(isTopChromeVisible));

  return {
    x: window.innerWidth - (isDesktop ? 28 : 18),
    y: railTop + slotIndex * rowPitchPx + (isDesktop ? 18 : 16),
  };
}

function getBookmarkBorderClass(status: ReaderTranslationTaskStatus) {
  if (status === 'ready') {
    return 'border-success-border';
  }

  if (status === 'error') {
    return 'border-danger-border';
  }

  return 'border-border-strong';
}

function getStatusTextClass(status: ReaderTranslationTaskStatus) {
  if (status === 'ready') {
    return 'text-success';
  }

  if (status === 'error') {
    return 'text-danger';
  }

  return 'text-fg-tertiary';
}
