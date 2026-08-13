import {useLayoutEffect, useRef, type UIEvent} from 'react';

export function useReaderTranslationAutoFollow({
  isStreaming,
  text,
}: {
  isStreaming: boolean;
  text: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const followsOutputRef = useRef(true);
  const previousTextLengthRef = useRef(text.length);
  const programmaticScrollTopRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (isStreaming && text.length < previousTextLengthRef.current) {
      followsOutputRef.current = true;
    }
    previousTextLengthRef.current = text.length;
  }, [isStreaming, text.length]);

  useLayoutEffect(() => {
    const container = containerRef.current;

    if (!container || !followsOutputRef.current) {
      return;
    }

    const scrollTop = Math.max(0, container.scrollHeight - container.clientHeight);
    programmaticScrollTopRef.current = scrollTop;
    container.scrollTop = scrollTop;
  }, [isStreaming, text]);

  function stopFollowing() {
    followsOutputRef.current = false;
    programmaticScrollTopRef.current = null;
  }

  function handleScroll(event: UIEvent<HTMLDivElement>) {
    const programmaticScrollTop = programmaticScrollTopRef.current;

    if (
      programmaticScrollTop !== null &&
      Math.abs(event.currentTarget.scrollTop - programmaticScrollTop) <= 1
    ) {
      programmaticScrollTopRef.current = null;
      return;
    }

    stopFollowing();
  }

  return {
    containerRef,
    onScroll: handleScroll,
    onTouchMove: stopFollowing,
    onWheel: stopFollowing,
  };
}
