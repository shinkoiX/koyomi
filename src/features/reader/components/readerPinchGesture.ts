export interface ReaderPinchState {
  centerX: number;
  centerY: number;
  distance: number;
}

export interface ReaderTouchPoint {
  x: number;
  y: number;
}

export function trackReaderTouchPointer(
  touchPointsById: Map<number, ReaderTouchPoint>,
  pointerId: number,
  point: ReaderTouchPoint,
  startsSequence: boolean,
) {
  if (startsSequence) {
    touchPointsById.clear();
  }

  touchPointsById.set(pointerId, point);
}

export function getReaderPinchState(touchPointsById: Map<number, ReaderTouchPoint>): ReaderPinchState | null {
  const touchPoints = [...touchPointsById.values()];

  if (touchPoints.length < 2) {
    return null;
  }

  const firstPoint = touchPoints[0];
  const secondPoint = touchPoints[1];

  return {
    centerX: (firstPoint.x + secondPoint.x) / 2,
    centerY: (firstPoint.y + secondPoint.y) / 2,
    distance: Math.hypot(secondPoint.x - firstPoint.x, secondPoint.y - firstPoint.y),
  };
}
