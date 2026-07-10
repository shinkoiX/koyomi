import type {CSSProperties, Key, MouseEvent} from 'react';

import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';
import {getReaderSurfaceClassName} from '@/features/reader/models/readerAppearanceSettings';
import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';

interface ReaderPageSurfaceProps {
  ariaHidden?: boolean;
  flow: ReaderPageFlow;
  html: string;
  key?: Key;
  offsetX?: string;
  offsetY?: string;
  onReaderLinkClick: (input: {chapterId: string; fragmentId: string | null}) => void;
  pageIndex: number;
  readerAppearanceSettings: ReaderAppearanceSettings;
  stacked?: boolean;
  surfaceStyle: CSSProperties;
  style: CSSProperties;
}

export function ReaderPageSurface({
  ariaHidden = false,
  flow,
  html,
  offsetX = '0%',
  offsetY = '0%',
  onReaderLinkClick,
  pageIndex,
  readerAppearanceSettings,
  stacked = false,
  surfaceStyle,
  style,
}: ReaderPageSurfaceProps) {
  return (
    <div
      aria-hidden={ariaHidden}
      className={`${stacked ? 'relative h-full w-full shrink-0' : 'absolute inset-0'} ${getReaderSurfaceClassName(readerAppearanceSettings.backgroundColor)}`}
      data-reader-page-index={pageIndex}
      style={{
        ...surfaceStyle,
        transform: stacked ? undefined : `translate3d(${offsetX}, ${offsetY}, 0)`,
        visibility: ariaHidden ? 'hidden' : undefined,
      }}
    >
      <div
        className={`reader-content reader-page-content reader-${flow}-page-content h-full w-full`}
        dangerouslySetInnerHTML={{__html: html}}
        onClick={(event) => handleReaderContentClick(event, onReaderLinkClick)}
        style={style}
      />
    </div>
  );
}

function handleReaderContentClick(
  event: MouseEvent<HTMLDivElement>,
  onReaderLinkClick: ReaderPageSurfaceProps['onReaderLinkClick'],
) {
  const linkElement = (event.target instanceof Element
    ? event.target.closest('a[data-reader-target-chapter]')
    : null) as HTMLAnchorElement | null;

  if (!linkElement) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();

  const chapterId = linkElement.dataset.readerTargetChapter;

  if (!chapterId) {
    return;
  }

  onReaderLinkClick({
    chapterId,
    fragmentId: linkElement.dataset.readerTargetFragment ?? null,
  });
}
