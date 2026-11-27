import type {Response} from 'express';

import {createLogger, getRequestId} from './logger.js';
import {getMangaReaderPage} from './manga/mangaReaderService.js';
import {getReaderSelectionMenuSettings} from './settings/readerSelectionMenuSettingsRepository.js';
import {
  getTranslationRuntimeSettings,
  isLlmTranslationProvider,
} from './settings/translationSettingsRepository.js';
import type {ReaderTranslationInput} from './translationRequest.js';
import {writeSseEvent} from './translation/sseEvents.js';
import {
  createTranslationCacheKey,
  deleteExpiredTranslationCacheEntries,
  getCachedTranslation,
  hashBuffer,
  hashText,
  markTranslationCacheHit,
  upsertTranslationCache,
} from './translation/translationCacheRepository.js';
import {
  streamGeminiTranslation,
  streamOpenAiTranslation,
  translateWithDeepLx,
} from './translation/translationProviders.js';

const translationLogger = createLogger({component: 'translationService'});

export function isReaderTranslationConfigured() {
  return getTranslationRuntimeSettings() !== null;
}

export async function streamReaderSelectionTranslation(
  input: ReaderTranslationInput,
  response: Response,
  signal?: AbortSignal,
) {
  const runtimeSettings = getTranslationRuntimeSettings();
  const requestId = getRequestId(response);
  const startedAt = performance.now();
  const selectedText = input.selectedText.trim();

  response.writeHead(200, {
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'Content-Type': 'text/event-stream; charset=utf-8',
    'X-Accel-Buffering': 'no',
  });

  if (!runtimeSettings) {
    writeSseEvent(response, 'error', {message: 'Translation is not configured.'});
    response.end();
    return;
  }

  if (!selectedText && !input.mangaImage) {
    writeSseEvent(response, 'error', {message: 'Selected text is required.'});
    response.end();
    return;
  }

  const isLlmProvider = isLlmTranslationProvider(runtimeSettings.provider);
  const model = isLlmProvider
    ? input.model?.trim() || runtimeSettings.defaultModel
    : '';

  if (isLlmProvider && !runtimeSettings.models.includes(model)) {
    writeSseEvent(response, 'error', {message: 'Translation model is not configured.'});
    response.end();
    return;
  }

  if (input.mangaImage && !isLlmProvider) {
    writeSseEvent(response, 'error', {
      message: `${getTranslationProviderName(runtimeSettings.provider)} does not accept images.`,
    });
    response.end();
    return;
  }

  const prompt = isLlmProvider
    ? input.prompt === undefined
      ? getReaderSelectionMenuSettings().chatGptPrompt
      : input.prompt.trim()
    : '';
  let selectedTextHash = hashText(selectedText);

  try {
    const mangaPage = input.mangaImage
      ? await getMangaReaderPage(
        input.bookId!,
        input.mangaImage.volumeId,
        input.mangaImage.pageIndex,
        input.mangaImage.pageLayout,
        input.mangaImage.pageTurnDirection,
        input.mangaImage.doublePageIncludesCover,
      )
      : null;
    const imageHash = mangaPage ? hashBuffer(mangaPage.buffer) : '';
    const cacheSource = imageHash
      ? `${selectedText}\n\n[image:${imageHash}]`
      : selectedText;
    selectedTextHash = hashText(cacheSource);
    const cacheKey = createTranslationCacheKey({
      baseUrl: runtimeSettings.baseUrl,
      model,
      prompt,
      provider: runtimeSettings.provider,
      selectedText: cacheSource,
      targetLang: runtimeSettings.targetLang,
    });
    const now = new Date();
    const deletedExpiredCacheEntryCount = deleteExpiredTranslationCacheEntries(now);

    if (deletedExpiredCacheEntryCount > 0) {
      translationLogger.info(
        {deletedCount: deletedExpiredCacheEntryCount},
        'Deleted expired translation cache entries',
      );
    }

    const cachedTranslation = getCachedTranslation(cacheKey, now);

    if (cachedTranslation) {
      markTranslationCacheHit(cacheKey, now);
      writeSseEvent(response, 'delta', {text: cachedTranslation});
      writeSseEvent(response, 'done', {cacheHit: true});
      response.end();
      logTranslationMetadata({
        bookId: input.bookId,
        cacheHit: true,
        durationMs: performance.now() - startedAt,
        model,
        provider: runtimeSettings.provider,
        requestId,
        selectedTextLength: selectedText.length,
        selectedTextHash,
        status: 'completed',
      });
      return;
    }

    const imageDataUrl = mangaPage
      ? `data:${mangaPage.contentType};base64,${mangaPage.buffer.toString('base64')}`
      : undefined;
    const translatedText = runtimeSettings.provider === 'deeplx'
      ? await translateWithDeepLx({
        apiKey: runtimeSettings.apiKey,
        baseUrl: runtimeSettings.baseUrl,
        onDelta: (text) => writeSseEvent(response, 'delta', {text}),
        selectedText,
        signal,
        targetLang: runtimeSettings.targetLang,
      })
      : runtimeSettings.provider === 'gemini'
        ? await streamGeminiTranslation({
          apiKey: runtimeSettings.apiKey,
          baseUrl: runtimeSettings.baseUrl,
          imageDataUrl,
          model,
          onDelta: (text) => writeSseEvent(response, 'delta', {text}),
          onThinking: (text) => writeSseEvent(response, 'thinking', {text}),
          prompt,
          selectedText,
          signal,
        })
        : await streamOpenAiTranslation({
          apiKey: runtimeSettings.apiKey,
          baseUrl: runtimeSettings.baseUrl,
          imageDataUrl,
          model,
          onDelta: (text) => writeSseEvent(response, 'delta', {text}),
          onThinking: (text) => writeSseEvent(response, 'thinking', {text}),
          prompt,
          selectedText,
          signal,
        });

    upsertTranslationCache({
      baseUrl: runtimeSettings.baseUrl,
      cacheKey,
      model,
      prompt,
      provider: runtimeSettings.provider,
      selectedText: cacheSource,
      selectedTextHash,
      translatedText,
    });

    writeSseEvent(response, 'done', {cacheHit: false});
    response.end();
    logTranslationMetadata({
      bookId: input.bookId,
      cacheHit: false,
      durationMs: performance.now() - startedAt,
      model,
      provider: runtimeSettings.provider,
      requestId,
      selectedTextLength: selectedText.length,
      selectedTextHash,
      status: 'completed',
    });
  } catch (error) {
    if (signal?.aborted) {
      if (!response.writableEnded) {
        response.end();
      }
      return;
    }

    translationLogger.warn({
      bookId: input.bookId,
      cacheHit: false,
      durationMs: performance.now() - startedAt,
      err: error,
      model,
      provider: runtimeSettings.provider,
      requestId,
      selectedTextHash,
      selectedTextLength: selectedText.length,
      status: 'failed',
    }, 'Reader selection translation failed');
    writeSseEvent(response, 'error', {message: getErrorMessage(error)});
    response.end();
  }
}

function getTranslationProviderName(provider: 'openai' | 'gemini' | 'deeplx') {
  if (provider === 'deeplx') {
    return 'DeepLX';
  }

  return provider === 'gemini' ? 'Google Gemini' : 'OpenAI';
}

function logTranslationMetadata(input: {
  bookId?: string;
  cacheHit: boolean;
  durationMs: number;
  model: string;
  provider: string;
  requestId: string;
  selectedTextHash: string;
  selectedTextLength: number;
  status: string;
}) {
  translationLogger.info(input, 'Reader selection translation completed');
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Translation failed.';
}
