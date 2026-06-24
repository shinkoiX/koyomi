import {useEffect, useRef} from 'react';

import {
  animateVerticalChapterTurn,
  type ReaderVerticalChapterTurnDirection,
} from './readerVerticalPageDom';

export function useReaderVerticalChapterTurn(frameElement: HTMLDivElement | null) {
  const animationRef = useRef<Animation | null>(null);

  useEffect(() => () => {
    animationRef.current?.cancel();
  }, []);

  function isChapterTurnActive() {
    return animationRef.current !== null;
  }

  function turnToAdjacentChapter(
    direction: ReaderVerticalChapterTurnDirection,
    onTurnStarted: () => void,
  ) {
    if (animationRef.current) {
      return false;
    }

    if (!frameElement) {
      onTurnStarted();
      return true;
    }

    const animation = animateVerticalChapterTurn(frameElement, direction, onTurnStarted);

    if (!animation) {
      return true;
    }

    animationRef.current = animation;
    void animation.finished.then(
      () => clearAnimation(animation),
      () => clearAnimation(animation),
    );
    return true;
  }

  function clearAnimation(animation: Animation) {
    if (animationRef.current === animation) {
      animationRef.current = null;
    }
  }

  return {
    isChapterTurnActive,
    turnToAdjacentChapter,
  };
}
