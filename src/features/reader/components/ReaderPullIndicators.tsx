import type {RefObject} from 'react';

import type {ReaderScrollAxis} from '@/features/reader/models/readerScrollAxis';

import {
  CHAPTER_PULL_INDICATOR_HEIGHT_PX,
  CHAPTER_PULL_INDICATOR_WIDTH_PX,
  getPullIndicatorHiddenOffset,
  getPullIndicatorLabel,
} from './readerPullPresentation';

interface ReaderPullIndicatorProps {
  axis: ReaderScrollAxis;
  indicatorRef: RefObject<HTMLDivElement | null>;
}

export function ReaderPreviousPullIndicator(props: ReaderPullIndicatorProps) {
  return <ReaderPullIndicator {...props} direction="previous" />;
}

export function ReaderNextPullIndicator(props: ReaderPullIndicatorProps) {
  return <ReaderPullIndicator {...props} direction="next" />;
}

function ReaderPullIndicator({
  axis,
  direction,
  indicatorRef,
}: ReaderPullIndicatorProps & {direction: 'next' | 'previous'}) {
  const isHorizontal = axis === 'horizontal';
  const isPrevious = direction === 'previous';
  const edgeClassName = isHorizontal
    ? `inset-y-0 ${isPrevious ? 'right-0' : 'left-0'} my-auto`
    : `inset-x-0 ${isPrevious ? 'top-0' : 'bottom-0'} mx-auto`;
  const arrowRotation = isHorizontal ? (isPrevious ? 90 : -90) : (isPrevious ? 0 : 180);

  return (
    <div className="pointer-events-none fixed inset-0 z-60 overflow-hidden md:hidden">
      <div
        ref={indicatorRef}
        aria-hidden="true"
        aria-label={getPullIndicatorLabel(direction, false, false)}
        className={`group/reader-pull absolute flex flex-col items-center justify-center gap-2 px-2 py-2 text-accent will-change-transform ${edgeClassName}`}
        data-ready="false"
        data-boundary="false"
        role="status"
        style={{
          height: CHAPTER_PULL_INDICATOR_HEIGHT_PX,
          width: CHAPTER_PULL_INDICATOR_WIDTH_PX,
          transform: `translate${isHorizontal ? 'X' : 'Y'}(${getPullIndicatorHiddenOffset(axis, direction)}px)`,
          transitionDuration: '0ms',
          transitionProperty: 'transform',
        }}
      >
        <div
          className="h-8 w-8 shrink-0"
          data-reader-pull-icon
          style={{transform: 'scale(var(--reader-pull-scale, 1))'}}
        >
          <svg
            aria-hidden="true"
            className="h-full w-full -rotate-90 group-data-[ready=true]/reader-pull:hidden group-data-[boundary=true]/reader-pull:hidden"
            data-reader-pull-ring
            fill="none"
            viewBox="0 0 48 48"
          >
            <circle className="stroke-current opacity-20" cx="24" cy="24" r="20" strokeWidth="4" />
            <circle
              className="stroke-current"
              cx="24"
              cy="24"
              pathLength="100"
              r="20"
              strokeDasharray="100"
              strokeLinecap="round"
              strokeWidth="4"
              style={{strokeDashoffset: 'var(--reader-pull-offset, 100)'}}
            />
          </svg>
          <svg
            aria-hidden="true"
            className="hidden h-full w-full group-data-[ready=true]/reader-pull:block"
            data-reader-pull-arrow
            fill="none"
            style={{transform: `rotate(${arrowRotation}deg)`}}
            viewBox="0 0 24 24"
          >
            <circle cx="12" cy="12" fill="currentColor" r="12" />
            <path
              className="stroke-surface"
              d="M12 6v12m-6-6 6-6 6 6"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
            />
          </svg>
          <svg
            aria-hidden="true"
            className="hidden h-full w-full text-fg-secondary group-data-[boundary=true]/reader-pull:block"
            data-reader-pull-boundary
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle cx="12" cy="12" fill="currentColor" opacity="0.12" r="12" />
            <path d="M7 12h10" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
          </svg>
        </div>
        <span className="reader-pull-label text-center text-xs leading-4 text-fg-secondary">
          {getPullIndicatorLabel(direction, false, false)}
        </span>
      </div>
    </div>
  );
}
