import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';
import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';

export type ReaderMarginGroupId =
  | 'horizontalPageTurn'
  | 'horizontalScroll'
  | 'verticalPageTurn'
  | 'verticalScroll';

export const readerMarginGroupIds = [
  'horizontalScroll',
  'verticalScroll',
  'horizontalPageTurn',
  'verticalPageTurn',
] as const satisfies readonly ReaderMarginGroupId[];

export function getActiveReaderMarginGroupId(settings: ReaderAppearanceSettings): ReaderMarginGroupId {
  if (settings.readingMode === 'pageTurn') {
    return settings.readingDirection === 'vertical' ? 'verticalPageTurn' : 'horizontalPageTurn';
  }

  return settings.readingDirection === 'vertical' ? 'verticalScroll' : 'horizontalScroll';
}

export function getReaderPageTurnMargins(settings: ReaderAppearanceSettings, flow: ReaderPageFlow) {
  return flow === 'vertical' ? settings.verticalPageTurnMargins : settings.horizontalPageTurnMargins;
}

export function getReaderActivePageTurnMargins(settings: ReaderAppearanceSettings) {
  return settings.readingDirection === 'vertical'
    ? settings.verticalPageTurnMargins
    : settings.horizontalPageTurnMargins;
}

export function getReaderHorizontalScrollMargins(settings: ReaderAppearanceSettings) {
  return settings.horizontalScrollMargins;
}

export function getReaderVerticalScrollMargins(settings: ReaderAppearanceSettings) {
  return settings.verticalScrollMargins;
}
