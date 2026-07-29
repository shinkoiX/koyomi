import {
  mangaReaderBackgroundColors,
  mangaReaderPageLayoutModes,
  mangaReaderPageTurnDirections,
  mangaReaderReadingModes,
  type MangaReaderAppearanceSettings,
} from '@/features/reader/config/mangaAppearanceSettings';
import {
  readerBackgroundThemes,
  readerReadingDirections,
  readerReadingModes,
  type ReaderAppearanceSettings,
} from '@/features/reader/config/appearanceSettings';

export interface ReaderVisualContentItemFixture {
  id: string;
  majorTitle?: string;
  order: number;
  pageCount: number;
  title: string;
}

export interface EpubReaderVisualFixture {
  appearance: Pick<
    ReaderAppearanceSettings,
    'backgroundColor' | 'readingDirection' | 'readingMode'
  >;
  author: string;
  bookId: string;
  chapters: ReaderVisualContentItemFixture[];
  contentRevision: string;
  fixtureId: string;
  paragraphs: string[];
  scenarioId: string;
  selectedChapterId: string;
  selectedChapterTitle: string;
  title: string;
}

export interface MangaReaderVisualPageFixture {
  height: number;
  imageAsset: string;
  index: number;
  sourcePageIndexes: number[];
  width: number;
}

export interface MangaReaderVisualFixture {
  appearance: Pick<
    MangaReaderAppearanceSettings,
    | 'backgroundColor'
    | 'doublePageIncludesCover'
    | 'pageLayoutMode'
    | 'pageScale'
    | 'pageTurnDirection'
    | 'readingMode'
  >;
  author: string;
  bookId: string;
  contentRevision: string;
  fixtureId: string;
  pages: MangaReaderVisualPageFixture[];
  scenarioId: string;
  selectedVolumeId: string;
  selectedVolumeTitle: string;
  title: string;
  volumes: ReaderVisualContentItemFixture[];
}

export interface ReaderVisualContractFixtures {
  epub: EpubReaderVisualFixture;
  manga: MangaReaderVisualFixture;
  schemaVersion: 1;
}

export function parseReaderVisualContractFixtures(
  value: unknown,
): ReaderVisualContractFixtures {
  const fixtures = requireRecord(value, 'reader visual fixtures');
  requireEqual(fixtures.schemaVersion, 1, 'schemaVersion');

  return {
    schemaVersion: 1,
    epub: parseEpubFixture(fixtures.epub),
    manga: parseMangaFixture(fixtures.manga),
  };
}

function parseEpubFixture(value: unknown): EpubReaderVisualFixture {
  const fixture = requireRecord(value, 'epub fixture');
  const appearance = requireRecord(fixture.appearance, 'epub appearance');

  return {
    appearance: {
      backgroundColor: requireEnum(
        appearance.backgroundColor,
        readerBackgroundThemes,
        'epub appearance backgroundColor',
      ),
      readingDirection: requireEnum(
        appearance.readingDirection,
        readerReadingDirections,
        'epub appearance readingDirection',
      ),
      readingMode: requireEnum(
        appearance.readingMode,
        readerReadingModes,
        'epub appearance readingMode',
      ),
    },
    author: requireString(fixture.author, 'epub author'),
    bookId: requireString(fixture.bookId, 'epub bookId'),
    chapters: requireArray(fixture.chapters, 'epub chapters').map(parseContentItem),
    contentRevision: requireString(fixture.contentRevision, 'epub contentRevision'),
    fixtureId: requireString(fixture.fixtureId, 'epub fixtureId'),
    paragraphs: requireArray(fixture.paragraphs, 'epub paragraphs').map(
      (paragraph) => requireString(paragraph, 'epub paragraph'),
    ),
    scenarioId: requireString(fixture.scenarioId, 'epub scenarioId'),
    selectedChapterId: requireString(fixture.selectedChapterId, 'epub selectedChapterId'),
    selectedChapterTitle: requireString(
      fixture.selectedChapterTitle,
      'epub selectedChapterTitle',
    ),
    title: requireString(fixture.title, 'epub title'),
  };
}

function parseMangaFixture(value: unknown): MangaReaderVisualFixture {
  const fixture = requireRecord(value, 'manga fixture');
  const appearance = requireRecord(fixture.appearance, 'manga appearance');

  return {
    appearance: {
      backgroundColor: requireEnum(
        appearance.backgroundColor,
        mangaReaderBackgroundColors,
        'manga appearance backgroundColor',
      ),
      doublePageIncludesCover: requireBoolean(
        appearance.doublePageIncludesCover,
        'manga appearance doublePageIncludesCover',
      ),
      pageLayoutMode: requireEnum(
        appearance.pageLayoutMode,
        mangaReaderPageLayoutModes,
        'manga appearance pageLayoutMode',
      ),
      pageScale: requireNumber(appearance.pageScale, 'manga appearance pageScale'),
      pageTurnDirection: requireEnum(
        appearance.pageTurnDirection,
        mangaReaderPageTurnDirections,
        'manga appearance pageTurnDirection',
      ),
      readingMode: requireEnum(
        appearance.readingMode,
        mangaReaderReadingModes,
        'manga appearance readingMode',
      ),
    },
    author: requireString(fixture.author, 'manga author'),
    bookId: requireString(fixture.bookId, 'manga bookId'),
    contentRevision: requireString(fixture.contentRevision, 'manga contentRevision'),
    fixtureId: requireString(fixture.fixtureId, 'manga fixtureId'),
    pages: requireArray(fixture.pages, 'manga pages').map(parseMangaPage),
    scenarioId: requireString(fixture.scenarioId, 'manga scenarioId'),
    selectedVolumeId: requireString(fixture.selectedVolumeId, 'manga selectedVolumeId'),
    selectedVolumeTitle: requireString(
      fixture.selectedVolumeTitle,
      'manga selectedVolumeTitle',
    ),
    title: requireString(fixture.title, 'manga title'),
    volumes: requireArray(fixture.volumes, 'manga volumes').map(parseContentItem),
  };
}

function parseContentItem(
  value: unknown,
  index: number,
): ReaderVisualContentItemFixture {
  const item = requireRecord(value, `content item ${index}`);
  const majorTitle = item.majorTitle;

  return {
    id: requireString(item.id, `content item ${index} id`),
    ...(majorTitle === undefined
      ? {}
      : {majorTitle: requireString(majorTitle, `content item ${index} majorTitle`)}),
    order: requireNumber(item.order, `content item ${index} order`),
    pageCount: requireNumber(item.pageCount, `content item ${index} pageCount`),
    title: requireString(item.title, `content item ${index} title`),
  };
}

function parseMangaPage(
  value: unknown,
  index: number,
): MangaReaderVisualPageFixture {
  const page = requireRecord(value, `manga page ${index}`);

  return {
    height: requireNumber(page.height, `manga page ${index} height`),
    imageAsset: requireString(page.imageAsset, `manga page ${index} imageAsset`),
    index: requireNumber(page.index, `manga page ${index} index`),
    sourcePageIndexes: requireArray(
      page.sourcePageIndexes,
      `manga page ${index} sourcePageIndexes`,
    ).map((sourceIndex) => requireNumber(sourceIndex, `manga page ${index} source index`)),
    width: requireNumber(page.width, `manga page ${index} width`),
  };
}

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object`);
  }

  return value as Record<string, unknown>;
}

function requireArray(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) {
    throw new TypeError(`${label} must be an array`);
  }

  return value;
}

function requireString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new TypeError(`${label} must be a non-empty string`);
  }

  return value;
}

function requireNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number`);
  }

  return value;
}

function requireBoolean(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') {
    throw new TypeError(`${label} must be a boolean`);
  }

  return value;
}

function requireEnum<const T extends readonly string[]>(
  value: unknown,
  values: T,
  label: string,
): T[number] {
  if (typeof value !== 'string' || !values.includes(value)) {
    throw new TypeError(`${label} must be one of ${values.join(', ')}`);
  }

  return value;
}

function requireEqual(value: unknown, expected: unknown, label: string) {
  if (value !== expected) {
    throw new TypeError(`${label} must equal ${String(expected)}`);
  }
}
