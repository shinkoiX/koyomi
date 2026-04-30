import type {ReaderSelectionMenuActionId, ReaderSelectionMenuSettings} from '@/features/library/models/types';

export const readerSelectionMenuActionIds = ['copy', 'search', 'chatgpt', 'share', 'translate'] as const satisfies readonly ReaderSelectionMenuActionId[];

export const readerSelectionMenuSettingsDefaults: ReaderSelectionMenuSettings = {
  actions: readerSelectionMenuActionIds.map((id) => ({
    enabled: true,
    id,
  })),
  chatGptPrompt: 'Translate to ZH',
};
