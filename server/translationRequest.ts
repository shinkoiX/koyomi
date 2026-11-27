import type {
  MangaReaderPageTurnDirection,
  MangaReaderResolvedPageLayout,
  TranslationSettingsInputRecord,
} from './types.js';

type ParseResult<T> = {success: true; data: T} | {success: false; error: string};

export interface ReaderTranslationInput {
  bookId?: string;
  mangaImage?: {
    doublePageIncludesCover: boolean;
    pageIndex: number;
    pageLayout: MangaReaderResolvedPageLayout;
    pageTurnDirection: MangaReaderPageTurnDirection;
    volumeId: string;
  };
  model?: string;
  prompt?: string;
  selectedText: string;
}

export function parseTranslationSettingsInput(body: unknown): ParseResult<TranslationSettingsInputRecord> {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (
    body.provider !== 'none'
    && body.provider !== 'openai'
    && body.provider !== 'gemini'
    && body.provider !== 'deeplx'
  ) {
    return {success: false, error: 'Translation provider is invalid.'};
  }

  if (typeof body.baseUrl !== 'string') {
    return {success: false, error: 'Translation base URL must be a string.'};
  }

  if (!Array.isArray(body.models) || body.models.some((model) => typeof model !== 'string')) {
    return {success: false, error: 'Translation models must be an array of strings.'};
  }

  if (typeof body.defaultModel !== 'string') {
    return {success: false, error: 'Default translation model must be a string.'};
  }

  if (typeof body.targetLang !== 'string') {
    return {success: false, error: 'Translation target language must be a string.'};
  }

  if ('apiKey' in body && body.apiKey !== undefined && typeof body.apiKey !== 'string') {
    return {success: false, error: 'Translation API key must be a string.'};
  }

  return {
    success: true,
    data: {
      apiKey: typeof body.apiKey === 'string' ? body.apiKey : undefined,
      baseUrl: body.baseUrl,
      defaultModel: body.defaultModel,
      models: body.models,
      provider: body.provider,
      targetLang: body.targetLang,
    },
  };
}

export function parseReaderTranslationInput(body: unknown): ParseResult<ReaderTranslationInput> {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (typeof body.selectedText !== 'string') {
    return {success: false, error: 'Selected text must be a string.'};
  }

  if ('bookId' in body && body.bookId !== undefined && typeof body.bookId !== 'string') {
    return {success: false, error: 'Book id must be a string.'};
  }

  if ('prompt' in body && body.prompt !== undefined && typeof body.prompt !== 'string') {
    return {success: false, error: 'Translation prompt must be a string.'};
  }

  if ('model' in body && body.model !== undefined && typeof body.model !== 'string') {
    return {success: false, error: 'Translation model must be a string.'};
  }

  const mangaImage = parseMangaImageReference(body.mangaImage);

  if (mangaImage.success === false) {
    return mangaImage;
  }

  if (mangaImage.data && typeof body.bookId !== 'string') {
    return {success: false, error: 'Book id is required for manga image translation.'};
  }

  return {
    success: true,
    data: {
      bookId: typeof body.bookId === 'string' ? body.bookId : undefined,
      mangaImage: mangaImage.data,
      model: typeof body.model === 'string' ? body.model : undefined,
      prompt: typeof body.prompt === 'string' ? body.prompt : undefined,
      selectedText: body.selectedText,
    },
  };
}

function parseMangaImageReference(
  value: unknown,
): ParseResult<ReaderTranslationInput['mangaImage']> {
  if (value === undefined) {
    return {success: true, data: undefined};
  }

  if (!isRecord(value)) {
    return {success: false, error: 'Manga image reference is invalid.'};
  }

  if (typeof value.volumeId !== 'string' || value.volumeId.trim() === '') {
    return {success: false, error: 'Manga volume id is required.'};
  }

  if (
    typeof value.pageIndex !== 'number'
    || !Number.isInteger(value.pageIndex)
    || value.pageIndex < 0
  ) {
    return {success: false, error: 'Manga page index is invalid.'};
  }

  if (!isMangaPageLayout(value.pageLayout)) {
    return {success: false, error: 'Manga page layout is invalid.'};
  }

  if (!isMangaPageTurnDirection(value.pageTurnDirection)) {
    return {success: false, error: 'Manga page turn direction is invalid.'};
  }

  if (typeof value.doublePageIncludesCover !== 'boolean') {
    return {success: false, error: 'Manga double-page cover setting is invalid.'};
  }

  return {
    success: true,
    data: {
      doublePageIncludesCover: value.doublePageIncludesCover,
      pageIndex: Number(value.pageIndex),
      pageLayout: value.pageLayout,
      pageTurnDirection: value.pageTurnDirection,
      volumeId: value.volumeId,
    },
  };
}

function isMangaPageLayout(value: unknown): value is MangaReaderResolvedPageLayout {
  return value === 'original' || value === 'single' || value === 'double';
}

function isMangaPageTurnDirection(value: unknown): value is MangaReaderPageTurnDirection {
  return value === 'rightToLeft' || value === 'leftToRight';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
