import type {
  MangaReaderPageTurnDirection,
} from '@/features/reader/config/mangaAppearanceSettings';
import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';

export function getMangaReaderPageTurnSlideFlow(
  pageTurnDirection: MangaReaderPageTurnDirection,
): ReaderPageFlow {
  return pageTurnDirection === 'rightToLeft' ? 'vertical' : 'horizontal';
}

export function isMangaReaderPageTurnSliderReversed(
  pageTurnDirection: MangaReaderPageTurnDirection,
) {
  return pageTurnDirection === 'rightToLeft';
}
