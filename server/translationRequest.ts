import type {TranslationSettingsInputRecord} from './types.js';

type ParseResult<T> = {success: true; data: T} | {success: false; error: string};

export function parseTranslationSettingsInput(body: unknown): ParseResult<TranslationSettingsInputRecord> {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (body.provider !== 'none' && body.provider !== 'openai' && body.provider !== 'deeplx') {
    return {success: false, error: 'Translation provider is invalid.'};
  }

  if (typeof body.baseUrl !== 'string') {
    return {success: false, error: 'Translation base URL must be a string.'};
  }

  if (typeof body.model !== 'string') {
    return {success: false, error: 'Translation model must be a string.'};
  }

  if (typeof body.targetLang !== 'string') {
    return {success: false, error: 'Translation target language must be a string.'};
  }

  if (typeof body.fullTextLoggingEnabled !== 'boolean') {
    return {success: false, error: 'Full text logging setting must be a boolean.'};
  }

  if ('apiKey' in body && body.apiKey !== undefined && typeof body.apiKey !== 'string') {
    return {success: false, error: 'Translation API key must be a string.'};
  }

  return {
    success: true,
    data: {
      apiKey: typeof body.apiKey === 'string' ? body.apiKey : undefined,
      baseUrl: body.baseUrl,
      fullTextLoggingEnabled: body.fullTextLoggingEnabled,
      model: body.model,
      provider: body.provider,
      targetLang: body.targetLang,
    },
  };
}

export function parseReaderTranslationInput(body: unknown): ParseResult<{bookId?: string; selectedText: string}> {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (typeof body.selectedText !== 'string') {
    return {success: false, error: 'Selected text must be a string.'};
  }

  if ('bookId' in body && body.bookId !== undefined && typeof body.bookId !== 'string') {
    return {success: false, error: 'Book id must be a string.'};
  }

  return {
    success: true,
    data: {
      bookId: typeof body.bookId === 'string' ? body.bookId : undefined,
      selectedText: body.selectedText,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
