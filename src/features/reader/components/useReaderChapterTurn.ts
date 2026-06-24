import {useEffect, useRef} from 'react';

import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';
import {
  animateReaderChapterTurn,
  type ReaderChapterTurnDirection,
} from './readerPageDom';

export function useReaderChapterTurn(frameElement: HTMLDivElement | null, flow: ReaderPageFlow) {
  const animationRef = useRef<Animation | null>(null);

  useEffect(() => () => {
    animationRef.current?.cancel();
  }, []);

  function isChapterTurnActive() {
    return animationRef.current !== null;
  }

  function turnToAdjacentChapter(
    direction: ReaderChapterTurnDirection,
    onTurnStarted: () => void,
  ) {
    if (animationRef.current) {
      return false;
    }

    if (!frameElement) {
      onTurnStarted();
      return true;
    }

    const animation = animateReaderChapterTurn(frameElement, flow, direction, onTurnStarted);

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
