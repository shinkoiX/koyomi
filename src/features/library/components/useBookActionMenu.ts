import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';

import {designTokens} from '@/theme/tokens';

interface BookActionMenuPosition {
  left: number;
  top: number;
}

interface UseBookActionMenuInput {
  cardRef: RefObject<HTMLDivElement | null>;
  triggerRef: RefObject<HTMLButtonElement | null>;
}

type MenuAnchor =
  | {kind: 'touch'}
  | {kind: 'trigger'};

const longPressDelayMs = 500;
const longPressMovementThreshold = 10;
const menuGap = 8;
const viewportMargin = 12;
const defaultMenuWidth = designTokens.sizesDp.libraryMenuMaxWidth;
const defaultMenuHeight = 224;
const actionMenuOpenedEventName = 'koyomi:action-menu-opened';

export function useBookActionMenu({cardRef, triggerRef}: UseBookActionMenuInput) {
  const menuId = useId();
  const menuRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const suppressClickTimerRef = useRef<number | null>(null);
  const longPressPointerRef = useRef<{id: number; x: number; y: number} | null>(null);
  const menuAnchorRef = useRef<MenuAnchor | null>(null);
  const suppressNextClickRef = useRef(false);
  const lastPointerTypeRef = useRef('');
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<BookActionMenuPosition>({left: viewportMargin, top: viewportMargin});

  const focusFirstItem = useCallback(() => {
    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus({preventScroll: true});
  }, []);

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    longPressPointerRef.current = null;
  }, []);

  const clearClickSuppression = useCallback(() => {
    if (suppressClickTimerRef.current !== null) {
      window.clearTimeout(suppressClickTimerRef.current);
      suppressClickTimerRef.current = null;
    }

    suppressNextClickRef.current = false;
  }, []);

  const calculatePosition = useCallback((anchor: MenuAnchor, width: number, height: number) => {
    const cardBounds = cardRef.current?.getBoundingClientRect();
    const triggerBounds = triggerRef.current?.getBoundingClientRect();
    const horizontalAnchor = anchor.kind === 'trigger' ? triggerBounds ?? cardBounds : cardBounds;

    if (!horizontalAnchor) {
      return {left: viewportMargin, top: viewportMargin};
    }

    const left = clamp(
      horizontalAnchor.right - width,
      viewportMargin,
      window.innerWidth - width - viewportMargin,
    );
    const verticalAnchor = anchor.kind === 'trigger' ? triggerBounds ?? cardBounds : cardBounds;
    const anchorTop = verticalAnchor?.top ?? viewportMargin;
    const anchorBottom = verticalAnchor?.bottom ?? viewportMargin;
    const belowTop = anchorBottom + menuGap;
    const aboveTop = anchorTop - height - menuGap;
    const top = belowTop + height <= window.innerHeight - viewportMargin
      ? belowTop
      : aboveTop >= viewportMargin
        ? aboveTop
        : clamp(belowTop, viewportMargin, window.innerHeight - height - viewportMargin);

    return {left, top};
  }, [cardRef, triggerRef]);

  const openMenu = useCallback((anchor: MenuAnchor) => {
    window.dispatchEvent(new CustomEvent<string>(actionMenuOpenedEventName, {detail: menuId}));
    menuAnchorRef.current = anchor;
    setPosition(calculatePosition(anchor, defaultMenuWidth, defaultMenuHeight));
    setIsOpen(true);
  }, [calculatePosition, menuId]);

  const closeMenu = useCallback((restoreFocus = false) => {
    setIsOpen(false);

    if (restoreFocus) {
      window.requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, [triggerRef]);

  useEffect(() => {
    function closeOnAnotherMenuOpen(event: Event) {
      if ((event as CustomEvent<string>).detail !== menuId) {
        closeMenu();
      }
    }

    window.addEventListener(actionMenuOpenedEventName, closeOnAnotherMenuOpen);

    return () => window.removeEventListener(actionMenuOpenedEventName, closeOnAnotherMenuOpen);
  }, [closeMenu, menuId]);

  useLayoutEffect(() => {
    if (!isOpen || !menuAnchorRef.current || !menuRef.current) {
      return;
    }

    setPosition(calculatePosition(menuAnchorRef.current, menuRef.current.offsetWidth, menuRef.current.offsetHeight));
    focusFirstItem();
  }, [calculatePosition, focusFirstItem, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function closeOnOutsidePointerDown(event: globalThis.PointerEvent) {
      if (
        event.target instanceof Node
        && (triggerRef.current?.contains(event.target) || menuRef.current?.contains(event.target))
      ) {
        return;
      }

      closeMenu();
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        closeMenu(true);
      }
    }

    function closeOnViewportChange(event: Event) {
      if (event.target === menuRef.current) return;
      closeMenu();
    }

    window.addEventListener('pointerdown', closeOnOutsidePointerDown);
    window.addEventListener('keydown', closeOnEscape);
    window.addEventListener('resize', closeOnViewportChange);
    window.addEventListener('scroll', closeOnViewportChange, true);

    return () => {
      window.removeEventListener('pointerdown', closeOnOutsidePointerDown);
      window.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('resize', closeOnViewportChange);
      window.removeEventListener('scroll', closeOnViewportChange, true);
    };
  }, [closeMenu, isOpen, triggerRef]);

  useEffect(() => () => {
    clearLongPress();
    clearClickSuppression();
  }, [clearClickSuppression, clearLongPress]);

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    lastPointerTypeRef.current = event.pointerType;

    if ((event.pointerType !== 'touch' && event.pointerType !== 'pen') || event.button !== 0) {
      return;
    }

    clearLongPress();
    longPressPointerRef.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      longPressPointerRef.current = null;
      suppressNextClickRef.current = true;
      openMenu({kind: 'touch'});
    }, longPressDelayMs);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const activePointer = longPressPointerRef.current;

    if (!activePointer || activePointer.id !== event.pointerId) {
      return;
    }

    if (
      Math.abs(event.clientX - activePointer.x) > longPressMovementThreshold
      || Math.abs(event.clientY - activePointer.y) > longPressMovementThreshold
    ) {
      clearLongPress();
    }
  }

  function handleClickCapture(event: ReactMouseEvent<HTMLDivElement>) {
    if (!suppressNextClickRef.current) {
      return;
    }

    clearClickSuppression();
    event.preventDefault();
    event.stopPropagation();
    // A synthesized click after a long press can move focus back to the card.
    focusFirstItem();
  }

  function handlePointerEnd() {
    clearLongPress();

    if (suppressNextClickRef.current) {
      suppressClickTimerRef.current = window.setTimeout(clearClickSuppression, 500);
    }
  }

  function handleContextMenu(event: ReactMouseEvent<HTMLDivElement>) {
    if (
      lastPointerTypeRef.current === 'touch'
      || lastPointerTypeRef.current === 'pen'
      || suppressNextClickRef.current
    ) {
      event.preventDefault();
    }
  }

  function handleTriggerClick(event: ReactMouseEvent<HTMLButtonElement>) {
    if (isOpen) {
      closeMenu();

      if (event.detail > 0) {
        triggerRef.current?.blur();
      }
      return;
    }

    openMenu({kind: 'trigger'});
  }

  return {
    cardInteractionProps: {
      onClickCapture: handleClickCapture,
      onContextMenu: handleContextMenu,
      onPointerCancel: handlePointerEnd,
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerEnd,
    },
    closeMenu,
    handleTriggerClick,
    isOpen,
    menuId,
    menuRef,
    position,
  };
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(Math.max(value, minimum), Math.max(minimum, maximum));
}

export type {BookActionMenuPosition};
