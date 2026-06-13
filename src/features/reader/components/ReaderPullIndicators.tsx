import type {RefObject} from 'react';

import type {ReaderScrollAxis} from '@/features/reader/models/readerScrollAxis';

import {CHAPTER_PULL_TRIGGER_PX, getPullIndicatorLabel} from './readerPullNavigation';

interface ReaderPullIndicatorRefs {
  indicatorRef: RefObject<HTMLDivElement | null>;
  labelRef: RefObject<HTMLDivElement | null>;
}

interface ReaderPullIndicatorProps extends ReaderPullIndicatorRefs {
  axis: ReaderScrollAxis;
}

export function ReaderPreviousPullIndicator({
  axis,
  indicatorRef,
  labelRef,
}: ReaderPullIndicatorProps) {
  if (axis === 'horizontal') {
    return (
      <div className="pointer-events-none fixed inset-y-0 right-0 z-40 overflow-hidden md:hidden">
        <HorizontalPullIndicator
          direction="previous"
          indicatorRef={indicatorRef}
          labelRef={labelRef}
          side="right"
        />
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-40 overflow-hidden md:hidden">
      <VerticalPullIndicator
        direction="previous"
        indicatorRef={indicatorRef}
        labelRef={labelRef}
      />
    </div>
  );
}

export function ReaderNextPullIndicator({
  axis,
  indicatorRef,
  labelRef,
}: ReaderPullIndicatorProps) {
  if (axis === 'horizontal') {
    return (
      <div className="pointer-events-none fixed inset-y-0 left-0 z-40 overflow-hidden md:hidden">
        <HorizontalPullIndicator
          direction="next"
          indicatorRef={indicatorRef}
          labelRef={labelRef}
          side="left"
        />
      </div>
    );
  }

  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-full overflow-hidden md:hidden"
      style={{height: `${CHAPTER_PULL_TRIGGER_PX}px`}}
    >
      <VerticalPullIndicator
        direction="next"
        indicatorRef={indicatorRef}
        labelRef={labelRef}
      />
    </div>
  );
}

function VerticalPullIndicator({
  direction,
  indicatorRef,
  labelRef,
}: ReaderPullIndicatorRefs & {direction: 'next' | 'previous'}) {
  const isPrevious = direction === 'previous';

  return (
    <div
      ref={indicatorRef}
      className="bg-reader-pull text-reader-pull-text will-change-transform"
      style={{
        height: `${CHAPTER_PULL_TRIGGER_PX}px`,
        transform: `translateY(${isPrevious ? '-' : ''}${CHAPTER_PULL_TRIGGER_PX}px)`,
        transitionDuration: '0ms',
        transitionProperty: 'transform',
      }}
    >
      <div
        ref={labelRef}
        className={`flex h-full justify-center px-6 text-center text-sm font-semibold ${
          isPrevious ? 'items-end pb-3' : 'items-start pt-3'
        }`}
      >
        {getPullIndicatorLabel(direction, false, false)}
      </div>
    </div>
  );
}

function HorizontalPullIndicator({
  direction,
  indicatorRef,
  labelRef,
  side,
}: ReaderPullIndicatorRefs & {direction: 'next' | 'previous'; side: 'left' | 'right'}) {
  return (
    <div
      ref={indicatorRef}
      className="h-full bg-reader-pull text-reader-pull-text will-change-transform"
      style={{
        transform: `translateX(${side === 'left' ? '-' : ''}${CHAPTER_PULL_TRIGGER_PX}px)`,
        transitionDuration: '0ms',
        transitionProperty: 'transform',
        width: `${CHAPTER_PULL_TRIGGER_PX}px`,
      }}
    >
      <div
        ref={labelRef}
        className="flex h-full items-center justify-center px-3 text-center text-sm font-semibold"
        style={{
          textOrientation: 'mixed',
          writingMode: 'vertical-rl',
        }}
      >
        {getPullIndicatorLabel(direction, false, false)}
      </div>
    </div>
  );
}
