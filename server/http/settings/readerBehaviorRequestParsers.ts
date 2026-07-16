import type {
  ReaderCacheSettingsRecord,
  ReaderSelectionMenuActionId,
  ReaderSelectionMenuSettingsRecord,
} from '../../types.js';
import {isRequestRecord} from './settingsRequestParserUtils.js';

export function parseReaderCacheSettingsInput(body: unknown):
  | {success: true; data: ReaderCacheSettingsRecord}
  | {success: false; error: string} {
  if (!isRequestRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const imageCacheLimitMb = parseReaderCacheSettingValue(body.imageCacheLimitMb);
  const textCacheLimitMb = parseReaderCacheSettingValue(body.textCacheLimitMb);
  const preloadAheadChapterCount = parseReaderCacheSettingValue(body.preloadAheadChapterCount);
  const preloadBehindChapterCount = parseReaderCacheSettingValue(body.preloadBehindChapterCount);
  const imageWarmAheadChapterCount = parseReaderCacheSettingValue(body.imageWarmAheadChapterCount);
  const imageKeepBehindChapterCount = parseReaderCacheSettingValue(body.imageKeepBehindChapterCount);
  const mangaPreloadAheadPageCount = parseReaderCacheSettingValue(body.mangaPreloadAheadPageCount);
  const mangaKeepBehindPageCount = parseReaderCacheSettingValue(body.mangaKeepBehindPageCount);

  if (
    imageCacheLimitMb === null || textCacheLimitMb === null ||
    preloadAheadChapterCount === null || preloadBehindChapterCount === null ||
    imageWarmAheadChapterCount === null || imageKeepBehindChapterCount === null ||
    mangaPreloadAheadPageCount === null || mangaKeepBehindPageCount === null
  ) {
    return {success: false, error: 'Reader cache settings must be -1 or a non-negative integer.'};
  }

  return {
    success: true,
    data: {
      imageCacheLimitMb,
      textCacheLimitMb,
      preloadAheadChapterCount,
      preloadBehindChapterCount,
      imageWarmAheadChapterCount,
      imageKeepBehindChapterCount,
      mangaPreloadAheadPageCount,
      mangaKeepBehindPageCount,
    },
  };
}

export function parseReaderSelectionMenuSettingsInput(body: unknown):
  | {success: true; data: ReaderSelectionMenuSettingsRecord}
  | {success: false; error: string} {
  if (!isRequestRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (typeof body.chatGptPrompt !== 'string') {
    return {success: false, error: 'ChatGPT prompt must be a string.'};
  }

  if (!Array.isArray(body.actions)) {
    return {success: false, error: 'Menu actions must be an array.'};
  }

  const seenActionIds = new Set<ReaderSelectionMenuActionId>();
  const actions: ReaderSelectionMenuSettingsRecord['actions'] = [];

  for (const action of body.actions) {
    if (!isRequestRecord(action)) {
      return {success: false, error: 'Menu actions must be objects.'};
    }

    if (!isReaderSelectionMenuActionId(action.id)) {
      return {success: false, error: 'Menu action id is invalid.'};
    }

    if (typeof action.enabled !== 'boolean') {
      return {success: false, error: 'Menu action enabled value must be a boolean.'};
    }

    if (seenActionIds.has(action.id)) {
      return {success: false, error: 'Menu action ids must be unique.'};
    }

    seenActionIds.add(action.id);
    actions.push({enabled: action.enabled, id: action.id});
  }

  if (actions.length === 0 || actions.every((action) => !action.enabled)) {
    return {success: false, error: 'At least one menu action must be enabled.'};
  }

  return {success: true, data: {actions, chatGptPrompt: body.chatGptPrompt}};
}

function parseReaderCacheSettingValue(value: unknown) {
  return typeof value === 'number' && Number.isInteger(value) && value >= -1 ? value : null;
}

function isReaderSelectionMenuActionId(value: unknown): value is ReaderSelectionMenuActionId {
  return value === 'copy' || value === 'search' || value === 'chatgpt' ||
    value === 'share' || value === 'translate';
}
