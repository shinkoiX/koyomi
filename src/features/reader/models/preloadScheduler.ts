export function buildReaderPreloadIndexSequence(
  totalChapterCount: number,
  currentChapterIndex: number,
  aheadLimit: number,
  behindLimit: number,
) {
  const sequence: number[] = [];
  const maximumAheadCount = aheadLimit === -1 ? totalChapterCount - currentChapterIndex - 1 : Math.max(aheadLimit, 0);
  const maximumBehindCount = behindLimit === -1 ? currentChapterIndex : Math.max(behindLimit, 0);
  let nextAheadOffset = 1;
  let nextBehindOffset = 1;

  while (nextAheadOffset <= maximumAheadCount || nextBehindOffset <= maximumBehindCount) {
    if (nextAheadOffset <= maximumAheadCount) {
      sequence.push(currentChapterIndex + nextAheadOffset);
      nextAheadOffset += 1;
    }

    if (nextBehindOffset <= maximumBehindCount) {
      sequence.push(currentChapterIndex - nextBehindOffset);
      nextBehindOffset += 1;
    }

    if (nextAheadOffset <= maximumAheadCount) {
      sequence.push(currentChapterIndex + nextAheadOffset);
      nextAheadOffset += 1;
    }
  }

  return sequence;
}

export function buildRetainedReaderChapterIndexSet(
  totalChapterCount: number,
  currentChapterIndex: number,
  aheadLimit: number,
  behindLimit: number,
) {
  const retainedIndexes = new Set<number>([currentChapterIndex]);
  const maximumAheadCount = aheadLimit === -1 ? totalChapterCount - currentChapterIndex - 1 : Math.max(aheadLimit, 0);
  const maximumBehindCount = behindLimit === -1 ? currentChapterIndex : Math.max(behindLimit, 0);

  for (let offset = 1; offset <= maximumAheadCount; offset += 1) {
    retainedIndexes.add(currentChapterIndex + offset);
  }

  for (let offset = 1; offset <= maximumBehindCount; offset += 1) {
    retainedIndexes.add(currentChapterIndex - offset);
  }

  return retainedIndexes;
}

export function sortReaderIndexesForEviction(indexes: number[], currentChapterIndex: number) {
  return [...indexes].sort((left, right) => {
    const leftDistance = Math.abs(left - currentChapterIndex);
    const rightDistance = Math.abs(right - currentChapterIndex);

    if (leftDistance !== rightDistance) {
      return rightDistance - leftDistance;
    }

    return right - left;
  });
}
