import {rakutenBooksPluginId} from '../settings/pluginConfigRepository.js';
import type {
  PluginSettingsRecord,
  ReaderCacheSettingsRecord,
  ReaderSelectionMenuActionId,
  ReaderSelectionMenuSettingsRecord,
} from '../types.js';

export function parseReaderCacheSettingsInput(body: unknown):
  | {success: true; data: ReaderCacheSettingsRecord}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const imageCacheLimitMb = parseReaderCacheSettingValue(body.imageCacheLimitMb);
  const textCacheLimitMb = parseReaderCacheSettingValue(body.textCacheLimitMb);
  const preloadAheadChapterCount = parseReaderCacheSettingValue(body.preloadAheadChapterCount);
  const preloadBehindChapterCount = parseReaderCacheSettingValue(body.preloadBehindChapterCount);
  const imageWarmAheadChapterCount = parseReaderCacheSettingValue(body.imageWarmAheadChapterCount);
  const imageKeepBehindChapterCount = parseReaderCacheSettingValue(body.imageKeepBehindChapterCount);

  if (
    imageCacheLimitMb === null ||
    textCacheLimitMb === null ||
    preloadAheadChapterCount === null ||
    preloadBehindChapterCount === null ||
    imageWarmAheadChapterCount === null ||
    imageKeepBehindChapterCount === null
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
    },
  };
}

export function parseReaderSelectionMenuSettingsInput(body: unknown):
  | {success: true; data: ReaderSelectionMenuSettingsRecord}
  | {success: false; error: string} {
  if (!isRecord(body)) {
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
    if (!isRecord(action)) {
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
    actions.push({
      enabled: action.enabled,
      id: action.id,
    });
  }

  if (actions.length === 0 || actions.every((action) => !action.enabled)) {
    return {success: false, error: 'At least one menu action must be enabled.'};
  }

  return {
    success: true,
    data: {
      actions,
      chatGptPrompt: body.chatGptPrompt,
    },
  };
}

export function parsePluginSettingsInput(body: unknown):
  | {success: true; data: PluginSettingsRecord}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  if (!Array.isArray(body.enabledPluginIds)) {
    return {success: false, error: 'Enabled plugin IDs must be an array.'};
  }

  if (body.enabledPluginIds.some((pluginId) => typeof pluginId !== 'string')) {
    return {success: false, error: 'Enabled plugin IDs must be strings.'};
  }

  return {
    success: true,
    data: {
      enabledPluginIds: body.enabledPluginIds,
    },
  };
}

export function parseRakutenBooksConfigInput(body: unknown):
  | {success: true; data: {accessKey: string; applicationId: string}}
  | {success: false; error: string} {
  if (!isRecord(body)) {
    return {success: false, error: 'Invalid request body.'};
  }

  const applicationId = typeof body.applicationId === 'string' ? body.applicationId.trim() : '';
  const accessKey = typeof body.accessKey === 'string' ? body.accessKey.trim() : '';

  if (!applicationId || !accessKey) {
    return {success: false, error: 'Application ID and access key are required.'};
  }

  return {
    success: true,
    data: {
      accessKey,
      applicationId,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseReaderCacheSettingValue(value: unknown) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -1) {
    return null;
  }

  return value;
}

function isReaderSelectionMenuActionId(value: unknown): value is ReaderSelectionMenuActionId {
  return (
    value === 'copy' ||
    value === 'search' ||
    value === 'chatgpt' ||
    value === 'share' ||
    value === 'translate'
  );
}
