import crypto from 'node:crypto';

import {database} from '../database.js';

interface TranslationCacheRecord {
  translated_text: string;
}

const translationCacheTtlMs = 24 * 60 * 60 * 1000;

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

export function getCachedTranslation(cacheKey: string, now: Date) {
  const cachedTranslation = getTranslationCacheStatement.get(
    cacheKey,
    now.toISOString(),
  ) as TranslationCacheRecord | undefined;

  return cachedTranslation?.translated_text ?? null;
}

export function markTranslationCacheHit(cacheKey: string, now: Date) {
  updateTranslationCacheHitStatement.run(now.toISOString(), cacheKey);
}

export function deleteExpiredTranslationCacheEntries(now: Date) {
  return deleteExpiredTranslationCacheStatement.run(now.toISOString()).changes;
}

export function upsertTranslationCache(input: {
  baseUrl: string;
  cacheKey: string;
  model: string;
  prompt: string;
  provider: string;
  selectedText: string;
  selectedTextHash: string;
  translatedText: string;
}) {
  const completedAt = new Date();

  upsertTranslationCacheStatement.run({
    baseUrl: input.baseUrl,
    cacheKey: input.cacheKey,
    createdAt: completedAt.toISOString(),
    expiresAt: new Date(completedAt.getTime() + translationCacheTtlMs).toISOString(),
    model: input.model,
    prompt: input.prompt,
    provider: input.provider,
    selectedText: input.selectedText,
    selectedTextHash: input.selectedTextHash,
    translatedText: input.translatedText,
  });
}

export function createTranslationCacheKey(input: {
  baseUrl: string;
  model: string;
  prompt: string;
  provider: string;
  selectedText: string;
  targetLang: string;
}) {
  return hashText(JSON.stringify(input));
}

export function hashText(text: string) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

export function hashBuffer(buffer: Uint8Array) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}
