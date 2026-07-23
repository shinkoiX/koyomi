export interface ReaderDomPoint {
  node: Node;
  offset: number;
}

export type ReaderSelectionSource = 'custom-touch' | 'native-mouse';

export interface ReaderSelectionAdapter {
  clear: () => void;
  extendFocusAtPoint: (readerElement: HTMLElement, x: number, y: number) => boolean;
  getAnchorPoint: () => ReaderDomPoint | null;
  getFocusPoint: () => ReaderDomPoint | null;
  getRange: () => Range | null;
  getText: () => string;
  isActive: () => boolean;
  source: ReaderSelectionSource;
}

export interface ReaderSelectionRect {
  bottom: number;
  height: number;
  left: number;
  right: number;
  top: number;
  width: number;
}

export interface ReaderSelectionHandlePoint {
  x: number;
  y: number;
}

export interface ReaderSelectionGeometry {
  anchorHandle: ReaderSelectionHandlePoint;
  focusHandle: ReaderSelectionHandlePoint;
  focusRect: ReaderSelectionRect;
  highlightRects: ReaderSelectionRect[];
}
