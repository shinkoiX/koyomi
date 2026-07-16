const animatedCatalogGridItemLimit = 12;
const catalogGridItemDelayStepSeconds = 0.018;

export interface CatalogGridItemPresentation {
  animationDelaySeconds: number;
  shouldAnimate: boolean;
}

export function getCatalogGridItemPresentation(index: number): CatalogGridItemPresentation {
  const normalizedIndex = Math.max(0, Math.trunc(index));
  const shouldAnimate = normalizedIndex < animatedCatalogGridItemLimit;

  return {
    animationDelaySeconds: shouldAnimate
      ? normalizedIndex * catalogGridItemDelayStepSeconds
      : 0,
    shouldAnimate,
  };
}

export function getAnimatedCatalogGridItemLimit() {
  return animatedCatalogGridItemLimit;
}
