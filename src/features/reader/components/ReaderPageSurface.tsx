import type {CSSProperties, MouseEvent} from 'react';

import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';
import {getReaderSurfaceClassName} from '@/features/reader/models/readerAppearanceSettings';
import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';

interface ReaderPageSurfaceProps {
  flow: ReaderPageFlow;
  html: string;
  offset?: string;
  onReaderLinkClick: (input: {chapterId: string; fragmentId: string | null}) => void;
  readerAppearanceSettings: ReaderAppearanceSettings;
  surfaceStyle: CSSProperties;
  style: CSSProperties;
}

export function ReaderPageSurface({
  flow,
  html,
  offset = '0%',
  onReaderLinkClick,
  readerAppearanceSettings,
  surfaceStyle,
  style,
}: ReaderPageSurfaceProps) {
  return (
    <div
      className={`absolute inset-0 ${getReaderSurfaceClassName(readerAppearanceSettings.backgroundColor)}`}
      style={{
        ...surfaceStyle,
        transform: `translate3d(${offset}, 0, 0)`,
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
