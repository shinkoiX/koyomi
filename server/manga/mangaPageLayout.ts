import sharp from 'sharp';

import type {
  MangaReaderPageTurnDirection,
  MangaReaderResolvedPageLayout,
} from '../types.js';
import type {MangaPageEntry} from './mangaSourceTypes.js';

const spreadAspectRatioThreshold = 1.2;

interface MangaSourcePage {
  height: number;
  index: number;
  isSpread: boolean;
  width: number;
}

export interface MangaReaderDisplayPage {
  index: number;
  parts: MangaReaderDisplayPagePart[];
  sourcePageIndexes: number[];
}

interface MangaReaderDisplayPagePart {
  crop?: MangaImageCrop;
  height: number;
  sourcePageIndex: number;
  width: number;
}

interface MangaImageCrop {
  height: number;
  left: number;
  top: number;
  width: number;
}

interface MangaRenderedPagePart {
  buffer: Buffer;
  channels: 1 | 2 | 3 | 4;
  height: number;
  width: number;
}

export async function buildMangaReaderDisplayPages(
  imageEntries: MangaPageEntry[],
  pageLayout: MangaReaderResolvedPageLayout,
  pageTurnDirection: MangaReaderPageTurnDirection,
  doublePageIncludesCover = false,
): Promise<MangaReaderDisplayPage[]> {
  if (pageLayout === 'original') {
    return buildOriginalDisplayPages(await readMangaSourcePages(imageEntries));
  }

  const sourcePages = await readMangaSourcePages(imageEntries);

  if (pageLayout === 'single') {
    return buildSingleDisplayPages(sourcePages, pageTurnDirection);
  }

  return buildDoubleDisplayPages(sourcePages, pageTurnDirection, doublePageIncludesCover);
}

export function getMangaReaderDisplayPageDimensions(
  displayPage: MangaReaderDisplayPage,
) {
  const height = Math.max(...displayPage.parts.map((part) => part.height));
  const width = displayPage.parts.reduce(
    (total, part) => total + (
      part.height === height
        ? part.width
        : Math.max(1, Math.round(part.width * height / part.height))
    ),
    0,
  );

  return {height, width};
}

export async function renderMangaReaderDisplayPage(
  displayPage: MangaReaderDisplayPage,
  imageEntries: MangaPageEntry[],
) {
  if (displayPage.parts.length === 1) {
    return renderSinglePagePart(displayPage.parts[0], imageEntries);
  }

  const outputHeight = Math.max(...displayPage.parts.map((part) => part.height));
  const normalizedParts = await Promise.all(
    displayPage.parts.map((part) => renderNormalizedRawPagePart(part, imageEntries, outputHeight)),
  );
  const outputWidth = normalizedParts.reduce((width, part) => width + part.width, 0);
  let left = 0;

  return sharp({
    create: {
      background: {b: 255, g: 255, r: 255},
      channels: 3,
      height: outputHeight,
      width: outputWidth,
    },
  })
    .composite(normalizedParts.map((part) => {
      const compositeInput = {
        input: part.buffer,
        left,
        raw: {
          channels: part.channels,
          height: part.height,
          width: part.width,
        },
        top: 0,
      };

      left += part.width;

      return compositeInput;
    }))
    .webp({effort: 1, quality: 82})
    .toBuffer();
}

async function readMangaSourcePages(imageEntries: MangaPageEntry[]) {
  return Promise.all(imageEntries.map(async (entry, index): Promise<MangaSourcePage> => {
    if (entry.width && entry.width > 0 && entry.height && entry.height > 0) {
      return {
        height: entry.height,
        index,
        isSpread: entry.width >= entry.height * spreadAspectRatioThreshold,
        width: entry.width,
      };
    }

    const metadata = await sharp(await entry.readBuffer())
      .rotate()
      .metadata();
    const width = metadata.width ?? 0;
    const height = metadata.height ?? 0;

    if (width <= 0 || height <= 0) {
      throw new Error('Manga page dimensions are unavailable.');
    }

    return {
      height,
      index,
      isSpread: width >= height * spreadAspectRatioThreshold,
      width,
    };
  }));
}

function buildOriginalDisplayPages(sourcePages: MangaSourcePage[]) {
  return sourcePages.map((sourcePage, index) => createDisplayPage([index], [{
    height: sourcePage.height,
    sourcePageIndex: index,
    width: sourcePage.width,
  }])).map((displayPage, index) => ({
    ...displayPage,
    index,
  }));
}

function buildSingleDisplayPages(
  sourcePages: MangaSourcePage[],
  pageTurnDirection: MangaReaderPageTurnDirection,
) {
  const displayPages: MangaReaderDisplayPage[] = [];

  for (const sourcePage of sourcePages) {
    if (sourcePage.isSpread) {
      displayPages.push(...createSplitDisplayPages(sourcePage, pageTurnDirection));
    } else {
      displayPages.push(createDisplayPage([sourcePage.index], [createFullPagePart(sourcePage)]));
    }
  }

  return reindexDisplayPages(displayPages);
}

function buildDoubleDisplayPages(
  sourcePages: MangaSourcePage[],
  pageTurnDirection: MangaReaderPageTurnDirection,
  includeCover: boolean,
) {
  const displayPages: MangaReaderDisplayPage[] = [];
  let sourcePageIndex = 0;

  while (sourcePageIndex < sourcePages.length) {
    const sourcePage = sourcePages[sourcePageIndex];
    const nextSourcePage = sourcePages[sourcePageIndex + 1];
    const shouldPairCover = includeCover && sourcePage.index === 0 && nextSourcePage !== undefined;
    const shouldKeepSingle =
      (!includeCover && sourcePage.index === 0) ||
      sourcePage.isSpread ||
      !nextSourcePage ||
      nextSourcePage.isSpread;

    if (shouldPairCover) {
      displayPages.push(createMergedDisplayPage(sourcePage, nextSourcePage, pageTurnDirection));
      sourcePageIndex += 2;
      continue;
    }

    if (shouldKeepSingle) {
      displayPages.push(createDisplayPage([sourcePage.index], [createFullPagePart(sourcePage)]));
      sourcePageIndex += 1;
      continue;
    }

    displayPages.push(createMergedDisplayPage(sourcePage, nextSourcePage, pageTurnDirection));
    sourcePageIndex += 2;
  }

  return reindexDisplayPages(displayPages);
}

function createSplitDisplayPages(
  sourcePage: MangaSourcePage,
  pageTurnDirection: MangaReaderPageTurnDirection,
) {
  const leftWidth = Math.floor(sourcePage.width / 2);
  const rightWidth = sourcePage.width - leftWidth;
  const leftPart = createCroppedPagePart(sourcePage, {
    height: sourcePage.height,
    left: 0,
    top: 0,
    width: leftWidth,
  });
  const rightPart = createCroppedPagePart(sourcePage, {
    height: sourcePage.height,
    left: leftWidth,
    top: 0,
    width: rightWidth,
  });
  const parts = pageTurnDirection === 'rightToLeft'
    ? [rightPart, leftPart]
    : [leftPart, rightPart];

  return parts.map((part) => createDisplayPage([sourcePage.index], [part]));
}

function createMergedDisplayPage(
  firstSourcePage: MangaSourcePage,
  secondSourcePage: MangaSourcePage,
  pageTurnDirection: MangaReaderPageTurnDirection,
) {
  const visualParts = pageTurnDirection === 'rightToLeft'
    ? [createFullPagePart(secondSourcePage), createFullPagePart(firstSourcePage)]
    : [createFullPagePart(firstSourcePage), createFullPagePart(secondSourcePage)];

  return createDisplayPage([firstSourcePage.index, secondSourcePage.index], visualParts);
}

function createFullPagePart(sourcePage: MangaSourcePage): MangaReaderDisplayPagePart {
  return {
    height: sourcePage.height,
    sourcePageIndex: sourcePage.index,
    width: sourcePage.width,
  };
}

function createCroppedPagePart(
  sourcePage: MangaSourcePage,
  crop: MangaImageCrop,
): MangaReaderDisplayPagePart {
  return {
    crop,
    height: crop.height,
    sourcePageIndex: sourcePage.index,
    width: crop.width,
  };
}

function createDisplayPage(
  sourcePageIndexes: number[],
  parts: MangaReaderDisplayPagePart[],
): MangaReaderDisplayPage {
  return {
    index: 0,
    parts,
    sourcePageIndexes,
  };
}

function reindexDisplayPages(displayPages: MangaReaderDisplayPage[]) {
  return displayPages.map((displayPage, index) => ({
    ...displayPage,
    index,
  }));
}

async function renderSinglePagePart(
  part: MangaReaderDisplayPagePart,
  imageEntries: MangaPageEntry[],
) {
  const sourceBuffer = await imageEntries[part.sourcePageIndex].readBuffer();
  const pipeline = sharp(sourceBuffer).rotate();
  const croppedPipeline = part.crop ? pipeline.extract(part.crop) : pipeline;

  return croppedPipeline
    .webp({effort: 1, quality: 82})
    .toBuffer();
}

async function renderNormalizedRawPagePart(
  part: MangaReaderDisplayPagePart,
  imageEntries: MangaPageEntry[],
  outputHeight: number,
): Promise<MangaRenderedPagePart> {
  const sourceBuffer = await imageEntries[part.sourcePageIndex].readBuffer();
  let pipeline = sharp(sourceBuffer).rotate();

  if (part.crop) {
    pipeline = pipeline.extract(part.crop);
  }

  if (part.height !== outputHeight) {
    const resizedWidth = Math.max(1, Math.round(part.width * outputHeight / part.height));
    pipeline = pipeline.resize({height: outputHeight, width: resizedWidth});
  }

  const {data, info} = await pipeline
    .flatten({background: {b: 255, g: 255, r: 255}})
    .removeAlpha()
    .raw()
    .toBuffer({resolveWithObject: true});

  return {
    buffer: data,
    channels: info.channels as 1 | 2 | 3 | 4,
    height: info.height,
    width: info.width,
  };
}
