import type {CSSProperties} from 'react';

import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';
import {getReaderContentStyle} from '@/features/reader/models/readerAppearanceSettings';

export function getReaderPageContentStyle(settings: ReaderAppearanceSettings): CSSProperties {
  return {
    ...getReaderContentStyle(settings),
    height: '100%',
    overflow: 'hidden',
    width: '100%',
  };
}

export function getReaderPageMarginStyles(settings: ReaderAppearanceSettings): {
  pageFrameStyle: CSSProperties;
  pageSurfaceStyle: CSSProperties;
} {
  const pageMargin = {
    bottom: `${settings.verticalMarginBottom}rem`,
    left: `${settings.horizontalMarginLeft}rem`,
    right: `${settings.horizontalMarginRight}rem`,
    top: `${settings.verticalMarginTop}rem`,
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
