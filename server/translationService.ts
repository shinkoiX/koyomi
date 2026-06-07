import fs from 'node:fs';
import path from 'node:path';

import type {Response} from 'express';

import {dataDirectoryPath} from './dataPaths.js';
import {getReaderSelectionMenuSettings} from './settings/readerSelectionMenuSettingsRepository.js';
import {createLogger, getRequestId} from './logger.js';
import {writeSseEvent} from './translation/sseEvents.js';
import {
  createTranslationCacheKey,
  deleteExpiredTranslationCacheEntries,
  getCachedTranslation,
  hashText,
  markTranslationCacheHit,
  upsertTranslationCache,
} from './translation/translationCacheRepository.js';
import {streamOpenAiTranslation, translateWithDeepLx} from './translation/translationProviders.js';
import {getTranslationRuntimeSettings} from './settings/translationSettingsRepository.js';

interface TranslateReaderSelectionInput {
  bookId?: string;
  selectedText: string;
}

const translationLogger = createLogger({component: 'translationService'});
const fullTextTranslationLogPath = path.join(dataDirectoryPath, 'logs', 'translation-full.jsonl');

export function isReaderTranslationConfigured() {
  return getTranslationRuntimeSettings() !== null;
}

export async function streamReaderSelectionTranslation(
  input: TranslateReaderSelectionInput,
  response: Response,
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

  if (!selectedText) {
    writeSseEvent(response, 'error', {message: 'Selected text is required.'});
    response.end();
    return;
  }

  const prompt = runtimeSettings.provider === 'openai'
    ? getReaderSelectionMenuSettings().chatGptPrompt
    : '';
  const selectedTextHash = hashText(selectedText);
  const cacheKey = createTranslationCacheKey({
    baseUrl: runtimeSettings.baseUrl,
    model: runtimeSettings.provider === 'openai' ? runtimeSettings.model : '',
    prompt,
    provider: runtimeSettings.provider,
    selectedText,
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
      model: runtimeSettings.model,
      provider: runtimeSettings.provider,
      requestId,
      selectedTextLength: selectedText.length,
      selectedTextHash,
      status: 'completed',
    });
    return;
  }

  try {
    const translatedText = runtimeSettings.provider === 'deeplx'
      ? await translateWithDeepLx({
        apiKey: runtimeSettings.apiKey,
        baseUrl: runtimeSettings.baseUrl,
        onDelta: (text) => writeSseEvent(response, 'delta', {text}),
        selectedText,
        targetLang: runtimeSettings.targetLang,
      })
      : await streamOpenAiTranslation({
        apiKey: runtimeSettings.apiKey,
        baseUrl: runtimeSettings.baseUrl,
        model: runtimeSettings.model,
        onDelta: (text) => writeSseEvent(response, 'delta', {text}),
        prompt,
        selectedText,
      });

    upsertTranslationCache({
      baseUrl: runtimeSettings.baseUrl,
      cacheKey,
      model: runtimeSettings.model,
      prompt,
      provider: runtimeSettings.provider,
      selectedText,
      selectedTextHash,
      translatedText,
    });

    if (runtimeSettings.fullTextLoggingEnabled) {
      appendFullTextTranslationLog({
        bookId: input.bookId,
        model: runtimeSettings.model,
        prompt,
        provider: runtimeSettings.provider,
        targetLang: runtimeSettings.targetLang,
        requestId,
        selectedText,
        selectedTextHash,
        translatedText,
      });
    }

    writeSseEvent(response, 'done', {cacheHit: false});
    response.end();
    logTranslationMetadata({
      bookId: input.bookId,
      cacheHit: false,
      durationMs: performance.now() - startedAt,
      model: runtimeSettings.model,
      provider: runtimeSettings.provider,
      requestId,
      selectedTextLength: selectedText.length,
      selectedTextHash,
      status: 'completed',
    });
  } catch (error) {
    translationLogger.warn({
      bookId: input.bookId,
      cacheHit: false,
      durationMs: performance.now() - startedAt,
      err: error,
      model: runtimeSettings.model,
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

function appendFullTextTranslationLog(input: {
  bookId?: string;
  model: string;
  prompt: string;
  provider: string;
  requestId: string;
  selectedText: string;
  selectedTextHash: string;
  targetLang: string;
  translatedText: string;
}) {
  fs.mkdirSync(path.dirname(fullTextTranslationLogPath), {recursive: true});
  fs.appendFileSync(fullTextTranslationLogPath, `${JSON.stringify({
    ...input,
    createdAt: new Date().toISOString(),
  })}\n`);
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Translation failed.';
}
