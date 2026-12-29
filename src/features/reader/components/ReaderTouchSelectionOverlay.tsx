import {createPortal} from 'react-dom';
import type {PointerEventHandler} from 'react';

import {useReaderPortalContainer} from './useReaderPortalContainer';
import type {ReaderTouchSelectionController} from './useReaderTouchSelection';

interface ReaderTouchSelectionOverlayProps {
  selection: ReaderTouchSelectionController;
}

export function ReaderTouchSelectionOverlay({
  selection,
}: ReaderTouchSelectionOverlayProps) {
  const portalContainer = useReaderPortalContainer();
  const presentation = selection.presentation;

  if (!presentation) {
    return null;
  }

  const handlesIgnoreHitTesting = presentation.phase === 'dragging'
    || presentation.phase === 'selecting';

  return createPortal(
    <div
      className="pointer-events-none fixed inset-0 z-[190]"
      data-reader-selection-ui="true"
    >
      {presentation.geometry.highlightRects.map((rect, index) => (
        <span
          key={`${index}-${rect.left}-${rect.top}`}
          className="reader-touch-selection-highlight fixed"
          style={{
            height: rect.height,
            left: rect.left,
            top: rect.top,
            width: rect.width,
          }}
        />
      ))}
      <ReaderTouchSelectionHandle
        disabled={handlesIgnoreHitTesting}
        kind="anchor"
        onPointerDown={(event) => selection.startHandleDrag('anchor', event)}
        point={presentation.geometry.anchorHandle}
      />
      <ReaderTouchSelectionHandle
        disabled={handlesIgnoreHitTesting}
        kind="focus"
        onPointerDown={(event) => selection.startHandleDrag('focus', event)}
        point={presentation.geometry.focusHandle}
      />
    </div>,
    portalContainer,
  );
}

function ReaderTouchSelectionHandle({
  disabled,
  kind,
  onPointerDown,
  point,
}: {
  disabled: boolean;
  kind: 'anchor' | 'focus';
  onPointerDown: PointerEventHandler<HTMLButtonElement>;
  point: {x: number; y: number};
}) {
  return (
    <button
      aria-label={`${kind} selection handle`}
      className={`reader-touch-selection-handle fixed h-11 w-11 -translate-x-1/2 ${
        disabled ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
      data-reader-selection-handle={kind}
      data-reader-selection-ui="true"
      onPointerDown={onPointerDown}
      style={{
        left: point.x,
        top: point.y,
      }}
      type="button"
    >
      <span className="reader-touch-selection-handle-stem" />
      <span className="reader-touch-selection-handle-dot" />
    </button>
  );
}
