import {createLogger} from '../logger.js';
import type {
  ReaderSelectionMenuActionId,
  ReaderSelectionMenuSettingsRecord,
} from '../types.js';
import {getAppSettingJson, upsertAppSettingJson} from './appSettingsStore.js';

const readerSelectionMenuSettingsKey = 'reader_selection_menu_settings';
const readerSelectionMenuActionIds = ['copy', 'search', 'chatgpt', 'share', 'translate'] as const satisfies readonly ReaderSelectionMenuActionId[];
const readerSelectionMenuSettingsLogger = createLogger({component: 'readerSelectionMenuSettingsRepository'});

const readerSelectionMenuSettingsDefaults: ReaderSelectionMenuSettingsRecord = {
  actions: readerSelectionMenuActionIds.map((id) => ({
    enabled: true,
    id,
  })),
  chatGptPrompt: 'Translate to ZH',
};

export function getReaderSelectionMenuSettings() {
  const parsedValue = getAppSettingJson<Partial<Record<keyof ReaderSelectionMenuSettingsRecord, unknown>>>(
    readerSelectionMenuSettingsKey,
  );

  return parsedValue ? normalizeReaderSelectionMenuSettings(parsedValue) : readerSelectionMenuSettingsDefaults;
}

export function updateReaderSelectionMenuSettings(settings: ReaderSelectionMenuSettingsRecord) {
  const normalizedSettings = normalizeReaderSelectionMenuSettings(settings);

  upsertAppSettingJson(readerSelectionMenuSettingsKey, normalizedSettings);

  readerSelectionMenuSettingsLogger.info(
    {
      chatGptPromptLength: normalizedSettings.chatGptPrompt.length,
      disabledActionIds: normalizedSettings.actions.filter((action) => !action.enabled).map((action) => action.id),
      enabledActionIds: normalizedSettings.actions.filter((action) => action.enabled).map((action) => action.id),
    },
    'Updated reader selection menu settings',
  );

  return normalizedSettings;
}

function normalizeReaderSelectionMenuSettings(
  settings: Partial<Record<keyof ReaderSelectionMenuSettingsRecord, unknown>>,
): ReaderSelectionMenuSettingsRecord {
  return {
    actions: normalizeReaderSelectionMenuActions(
      settings.actions,
      readerSelectionMenuSettingsDefaults.actions,
    ),
    chatGptPrompt: normalizeReaderSelectionMenuPrompt(
      settings.chatGptPrompt,
      readerSelectionMenuSettingsDefaults.chatGptPrompt,
    ),
  };
}

function normalizeReaderSelectionMenuPrompt(value: unknown, fallback: string) {
  return typeof value === 'string' ? value : fallback;
}

function normalizeReaderSelectionMenuActions(value: unknown, fallback: ReaderSelectionMenuSettingsRecord['actions']) {
  if (!Array.isArray(value)) {
    return fallback;
  }

  const seenActionIds = new Set<ReaderSelectionMenuActionId>();
  const normalizedActions: ReaderSelectionMenuSettingsRecord['actions'] = [];

  for (const action of value) {
    if (!isReaderSelectionMenuActionRecord(action) || seenActionIds.has(action.id)) {
      continue;
    }

    seenActionIds.add(action.id);
    normalizedActions.push({
      enabled: action.enabled,
      id: action.id,
    });
  }

  for (const id of readerSelectionMenuActionIds) {
    if (!seenActionIds.has(id)) {
      normalizedActions.push({
        enabled: fallback.find((action) => action.id === id)?.enabled ?? true,
        id,
      });
    }
  }

  if (normalizedActions.every((action) => !action.enabled)) {
    return fallback;
  }

  return normalizedActions;
}

function isReaderSelectionMenuActionRecord(value: unknown): value is {enabled: boolean; id: ReaderSelectionMenuActionId} {
  return (
    typeof value === 'object' &&
    value !== null &&
    'enabled' in value &&
    typeof value.enabled === 'boolean' &&
    'id' in value &&
    isReaderSelectionMenuActionId(value.id)
  );
}

function isReaderSelectionMenuActionId(value: unknown): value is ReaderSelectionMenuActionId {
  return typeof value === 'string' && readerSelectionMenuActionIds.includes(value as ReaderSelectionMenuActionId);
}
