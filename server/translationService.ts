import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import type {Response} from 'express';

import {database} from './database.js';
import {dataDirectoryPath} from './dataPaths.js';
import {getReaderSelectionMenuSettings} from './appSettingsRepository.js';
import {createLogger, getRequestId} from './logger.js';
import {getTranslationRuntimeSettings} from './translationSettingsRepository.js';

interface TranslateReaderSelectionInput {
  bookId?: string;
  selectedText: string;
}

interface TranslationCacheRecord {
  translated_text: string;
}

const translationCacheTtlMs = 24 * 60 * 60 * 1000;
const translationLogger = createLogger({component: 'translationService'});
const fullTextTranslationLogPath = path.join(dataDirectoryPath, 'logs', 'translation-full.jsonl');

const getTranslationCacheStatement = database.prepare(`
  SELECT translated_text
  FROM translation_cache
  WHERE cache_key = ? AND expires_at > ?
`);

const upsertTranslationCacheStatement = database.prepare(`
  INSERT INTO translation_cache (
    cache_key,
    provider,
    base_url,
    model,
    prompt,
    selected_text,
    selected_text_hash,
    translated_text,
    created_at,
    expires_at,
    last_hit_at
  )
  VALUES (
    @cacheKey,
    @provider,
    @baseUrl,
    @model,
    @prompt,
    @selectedText,
    @selectedTextHash,
    @translatedText,
    @createdAt,
    @expiresAt,
    NULL
  )
  ON CONFLICT(cache_key) DO UPDATE SET
    translated_text = excluded.translated_text,
    created_at = excluded.created_at,
    expires_at = excluded.expires_at,
    last_hit_at = NULL
`);

const updateTranslationCacheHitStatement = database.prepare(`
  UPDATE translation_cache
  SET last_hit_at = ?
  WHERE cache_key = ?
`);

const deleteExpiredTranslationCacheStatement = database.prepare(`
  DELETE FROM translation_cache
  WHERE expires_at <= ?
`);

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

  deleteExpiredTranslationCacheStatement.run(now.toISOString());

  const cachedTranslation = getTranslationCacheStatement.get(cacheKey, now.toISOString()) as TranslationCacheRecord | undefined;

  if (cachedTranslation) {
    updateTranslationCacheHitStatement.run(now.toISOString(), cacheKey);
    writeSseEvent(response, 'delta', {text: cachedTranslation.translated_text});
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

    const completedAt = new Date();
    upsertTranslationCacheStatement.run({
      baseUrl: runtimeSettings.baseUrl,
      cacheKey,
      createdAt: completedAt.toISOString(),
      expiresAt: new Date(completedAt.getTime() + translationCacheTtlMs).toISOString(),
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

async function streamOpenAiTranslation({
  apiKey,
  baseUrl,
  model,
  onDelta,
  prompt,
  selectedText,
}: {
  apiKey: string;
  baseUrl: string;
  model: string;
  onDelta: (text: string) => void;
  prompt: string;
  selectedText: string;
}) {
  const upstreamResponse = await fetch(`${baseUrl}/responses`, {
    body: JSON.stringify({
      input: buildTranslationPrompt(prompt, selectedText),
      model,
      stream: true,
    }),
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    method: 'POST',
  });

  if (!upstreamResponse.ok) {
    throw new Error(`Translation provider rejected the request (${upstreamResponse.status}).`);
  }

  if (!upstreamResponse.body) {
    throw new Error('Translation provider did not return a stream.');
  }

  let translatedText = '';

  for await (const event of parseSseStream(upstreamResponse.body)) {
    if (!event.data || event.data === '[DONE]') {
      continue;
    }

    const delta = extractOpenAiTextDelta(event.data);

    if (!delta) {
      continue;
    }

    translatedText += delta;
    onDelta(delta);
  }

  return translatedText;
}

async function translateWithDeepLx({
  apiKey,
  baseUrl,
  onDelta,
  selectedText,
  targetLang,
}: {
  apiKey: string;
  baseUrl: string;
  onDelta: (text: string) => void;
  selectedText: string;
  targetLang: string;
}) {
  const upstreamResponse = await fetch(getDeepLxTranslateUrl(baseUrl), {
    body: JSON.stringify({
      source_lang: 'auto',
      target_lang: targetLang,
      text: selectedText,
    }),
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    method: 'POST',
  });

  if (!upstreamResponse.ok) {
    throw new Error(`Translation provider rejected the request (${upstreamResponse.status}).`);
  }

  const payload = await upstreamResponse.json() as {data?: unknown; message?: unknown};

  if (typeof payload.data !== 'string') {
    throw new Error(typeof payload.message === 'string' ? payload.message : 'DeepLX response did not include translated text.');
  }

  onDelta(payload.data);
  return payload.data;
}

async function* parseSseStream(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const {done, value} = await reader.read();

    if (done) {
      break;
    }

    buffer += decoder.decode(value, {stream: true});
    const parts = buffer.split(/\r?\n\r?\n/);
    buffer = parts.pop() ?? '';

    for (const part of parts) {
      yield parseSseEvent(part);
    }
  }

  buffer += decoder.decode();

  if (buffer.trim()) {
    yield parseSseEvent(buffer);
  }
}

function parseSseEvent(rawEvent: string) {
  const event = {data: '', event: 'message'};

  for (const line of rawEvent.split(/\r?\n/)) {
    if (line.startsWith('event:')) {
      event.event = line.slice('event:'.length).trim();
      continue;
    }

    if (line.startsWith('data:')) {
      event.data += `${line.slice('data:'.length).trimStart()}\n`;
    }
  }

  event.data = event.data.replace(/\n$/, '');
  return event;
}

function extractOpenAiTextDelta(data: string) {
  try {
    const payload = JSON.parse(data) as {
      delta?: unknown;
      output_text?: unknown;
      type?: unknown;
    };

    if (
      payload.type === 'response.output_text.delta' &&
      typeof payload.delta === 'string'
    ) {
      return payload.delta;
    }

    if (
      payload.type === 'response.output_text.done' &&
      typeof payload.output_text === 'string'
    ) {
      return '';
    }
  } catch {
    return '';
  }

  return '';
}

function buildTranslationPrompt(prompt: string, selectedText: string) {
  const trimmedPrompt = prompt.trim();
  return trimmedPrompt ? `${trimmedPrompt}\n\n${selectedText}` : selectedText;
}

function writeSseEvent(response: Response, event: string, data: unknown) {
  response.write(`event: ${event}\n`);
  response.write(`data: ${JSON.stringify(data)}\n\n`);
}

function createTranslationCacheKey(input: {
  baseUrl: string;
  model: string;
  prompt: string;
  provider: string;
  selectedText: string;
  targetLang: string;
}) {
  return hashText(JSON.stringify(input));
}

function getDeepLxTranslateUrl(baseUrl: string) {
  return baseUrl.endsWith('/translate') ? baseUrl : `${baseUrl}/translate`;
}

function hashText(text: string) {
  return crypto.createHash('sha256').update(text).digest('hex');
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
