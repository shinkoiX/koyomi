export function buildPreloadIndexSequence(
  totalCount: number,
  currentIndex: number,
  aheadLimit: number,
  behindLimit: number,
) {
  const sequence: number[] = [];
  const availableAheadCount = totalCount - currentIndex - 1;
  const availableBehindCount = currentIndex;
  const maximumAheadCount = aheadLimit === -1
    ? availableAheadCount
    : Math.min(Math.max(aheadLimit, 0), availableAheadCount);
  const maximumBehindCount = behindLimit === -1
    ? availableBehindCount
    : Math.min(Math.max(behindLimit, 0), availableBehindCount);
  let nextAheadOffset = 1;
  let nextBehindOffset = 1;

  while (nextAheadOffset <= maximumAheadCount || nextBehindOffset <= maximumBehindCount) {
    if (nextAheadOffset <= maximumAheadCount) {
      sequence.push(currentIndex + nextAheadOffset);
      nextAheadOffset += 1;
    }

    if (nextBehindOffset <= maximumBehindCount) {
      sequence.push(currentIndex - nextBehindOffset);
      nextBehindOffset += 1;
    }

    if (nextAheadOffset <= maximumAheadCount) {
      sequence.push(currentIndex + nextAheadOffset);
      nextAheadOffset += 1;
    }
  }

  return sequence;
}

export function buildRetainedIndexSet(
  totalCount: number,
  currentIndex: number,
  aheadLimit: number,
  behindLimit: number,
) {
  const retainedIndexes = new Set<number>([currentIndex]);
  const availableAheadCount = totalCount - currentIndex - 1;
  const availableBehindCount = currentIndex;
  const maximumAheadCount = aheadLimit === -1
    ? availableAheadCount
    : Math.min(Math.max(aheadLimit, 0), availableAheadCount);
  const maximumBehindCount = behindLimit === -1
    ? availableBehindCount
    : Math.min(Math.max(behindLimit, 0), availableBehindCount);

  for (let offset = 1; offset <= maximumAheadCount; offset += 1) {
    retainedIndexes.add(currentIndex + offset);
  }

  for (let offset = 1; offset <= maximumBehindCount; offset += 1) {
    retainedIndexes.add(currentIndex - offset);
  }

  return retainedIndexes;
}

export function sortIndexesForEviction(indexes: number[], currentIndex: number) {
  return [...indexes].sort((left, right) => {
    const leftDistance = Math.abs(left - currentIndex);
    const rightDistance = Math.abs(right - currentIndex);

    if (leftDistance !== rightDistance) {
      return rightDistance - leftDistance;
    }

    return right - left;
  });
}
