import type {CSSProperties} from 'react';

import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';
import {getReaderContentStyle} from '@/features/reader/models/readerAppearanceSettings';
import {getReaderPageTurnMargins} from '@/features/reader/models/readerMargins';
import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';

export function getReaderPageContentStyle(settings: ReaderAppearanceSettings): CSSProperties {
  return {
    ...getReaderContentStyle(settings),
    height: '100%',
    overflow: 'hidden',
    width: '100%',
  };
}

export function getReaderPageMarginStyles(settings: ReaderAppearanceSettings, flow: ReaderPageFlow): {
  pageFrameStyle: CSSProperties;
  pageSurfaceStyle: CSSProperties;
} {
  const margins = getReaderPageTurnMargins(settings, flow);
  const pageMargin = {
    bottom: `${margins.bottom}rem`,
    left: `${margins.left}rem`,
    right: `${margins.right}rem`,
    top: `${margins.top}rem`,
  };

  return {
    pageFrameStyle: {
      bottom: pageMargin.bottom,
      left: pageMargin.left,
      right: pageMargin.right,
      top: pageMargin.top,
    },
    pageSurfaceStyle: {
      backfaceVisibility: 'hidden',
      paddingBottom: pageMargin.bottom,
      paddingLeft: pageMargin.left,
      paddingRight: pageMargin.right,
      paddingTop: pageMargin.top,
    },
  };
}
