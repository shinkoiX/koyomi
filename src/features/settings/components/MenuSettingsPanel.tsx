import {useState, type ComponentType, type DragEventHandler, type Key} from 'react';

import {Bot, ChevronDown, ChevronUp, Copy, GripVertical, Languages, Search, Share2} from 'lucide-react';

import type {ReaderSelectionMenuActionId} from '@/features/library/models/types';
import {useReaderSelectionMenuSettingsViewModel} from '@/features/settings/hooks/useReaderSelectionMenuSettingsViewModel';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {SectionLabel, SectionTitle} from './SettingsPrimitives';
import {TranslationSettingsDialog} from './TranslationSettingsDialog';

const menuActionPresentation: Record<ReaderSelectionMenuActionId, {
  icon: ComponentType<{className?: string}>;
  label: string;
}> = {
  chatgpt: {
    icon: Bot,
    label: messages.reader.selection.chatgpt,
  },
  copy: {
    icon: Copy,
    label: messages.reader.selection.copy,
  },
  search: {
    icon: Search,
    label: messages.reader.selection.search,
  },
  share: {
    icon: Share2,
    label: messages.reader.selection.share,
  },
  translate: {
    icon: Languages,
    label: messages.reader.selection.translate,
  },
};

export function MenuSettingsPanel() {
  const viewModel = useReaderSelectionMenuSettingsViewModel();
  const [draggedActionId, setDraggedActionId] = useState<ReaderSelectionMenuActionId | null>(null);
  const isTranslationEnabled = viewModel.translationSettings?.provider === 'openai'
    || viewModel.translationSettings?.provider === 'deeplx';

  return (
    <div className="max-w-2xl space-y-8">
      <SectionTitle>{messages.settings.menuTitle}</SectionTitle>
      <p className={`text-sm ${themeClasses.textSecondary}`}>{messages.settings.menuDescription}</p>

      <div>
        <SectionLabel>{messages.settings.menuForm.chatgptPrompt}</SectionLabel>
        <textarea
          className="mt-2 min-h-28 w-full resize-y rounded-xl border border-border-subtle bg-surface px-4 py-3 text-base text-fg-primary outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent-soft disabled:opacity-60"
          disabled={viewModel.isLoading}
          onChange={(event) => {
            viewModel.updateChatGptPrompt(event.target.value);
          }}
          spellCheck={false}
          value={viewModel.chatGptPrompt}
        />
      </div>

      <div>
        <SectionLabel>{messages.settings.menuForm.menuActions}</SectionLabel>
        <div className="mt-3 space-y-2">
          {viewModel.actions.map((action, index) => {
            const presentation = menuActionPresentation[action.id];

            return (
              <MenuActionRow
                key={action.id}
                actionId={action.id}
                disabled={viewModel.isLoading || (action.id === 'translate' && viewModel.isSavingTranslationSettings)}
                enabled={action.id === 'translate' ? isTranslationEnabled && action.enabled : action.enabled}
                icon={presentation.icon}
                isDragging={draggedActionId === action.id}
                isFirst={index === 0}
                isLast={index === viewModel.actions.length - 1}
                label={presentation.label}
                onDragEnd={() => setDraggedActionId(null)}
                onDragOver={(event) => event.preventDefault()}
                onDragStart={() => setDraggedActionId(action.id)}
                onDrop={() => {
                  if (draggedActionId) {
                    viewModel.reorderAction(draggedActionId, action.id);
                  }

                  setDraggedActionId(null);
                }}
                onMoveDown={() => viewModel.moveAction(action.id, 1)}
                onMoveUp={() => viewModel.moveAction(action.id, -1)}
                onToggle={(enabled) => viewModel.toggleAction(action.id, enabled)}
              />
            );
          })}
        </div>
      </div>

      {viewModel.errorMessage ? <p className={`text-sm ${themeClasses.errorText}`}>{viewModel.errorMessage}</p> : null}

      <div>
        <button
          className={themeClasses.controlButton}
          disabled={viewModel.isLoading || viewModel.isSaving}
          onClick={viewModel.resetToDefault}
          type="button"
        >
          {messages.common.default}
        </button>
      </div>

      {viewModel.isTranslationDialogOpen ? (
        <TranslationSettingsDialog
          apiKeyConfigured={
            viewModel.translationDraft.provider === 'openai'
              ? viewModel.translationSettings?.openAiApiKeyConfigured === true
              : viewModel.translationSettings?.deeplxApiKeyConfigured === true
          }
          draft={viewModel.translationDraft}
          errorMessage={viewModel.translationDialogErrorMessage}
          isSaving={viewModel.isSavingTranslationSettings}
          onChange={viewModel.updateTranslationDraft}
          onClose={viewModel.closeTranslationDialog}
          onSave={() => {
            void viewModel.saveTranslationSettings();
          }}
        />
      ) : null}
    </div>
  );
}

function MenuActionRow({
  actionId,
  disabled,
  enabled,
  icon: Icon,
  isDragging,
  isFirst,
  isLast,
  label,
  onDragEnd,
  onDragOver,
  onDragStart,
  onDrop,
  onMoveDown,
  onMoveUp,
  onToggle,
}: {
  actionId: ReaderSelectionMenuActionId;
  disabled: boolean;
  enabled: boolean;
  icon: ComponentType<{className?: string}>;
  isDragging: boolean;
  isFirst: boolean;
  isLast: boolean;
  key?: Key;
  label: string;
  onDragEnd: () => void;
  onDragOver: DragEventHandler<HTMLDivElement>;
  onDragStart: () => void;
  onDrop: () => void;
  onMoveDown: () => void;
  onMoveUp: () => void;
  onToggle: (enabled: boolean) => void;
}) {
  return (
    <div
      className={`flex items-center gap-3 rounded-xl border border-border-subtle bg-surface px-3 py-3 transition ${
        isDragging ? 'opacity-60 ring-2 ring-accent-soft' : ''
      }`}
      draggable={!disabled}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', actionId);
        onDragStart();
      }}
      onDrop={(event) => {
        event.preventDefault();
        onDrop();
      }}
    >
      <GripVertical className="h-5 w-5 shrink-0 cursor-grab text-fg-tertiary" />
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-fg-secondary">
          <Icon className="h-4 w-4" />
        </div>
        <span className="truncate text-sm font-medium text-fg-primary">{label}</span>
      </div>
      <div className="flex items-center gap-1">
        <button
          className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary disabled:cursor-not-allowed disabled:opacity-40"
          disabled={disabled || isFirst}
          onClick={onMoveUp}
          title={messages.settings.menuForm.moveUp}
          type="button"
        >
          <ChevronUp className="h-4 w-4" />
        </button>
        <button
          className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary disabled:cursor-not-allowed disabled:opacity-40"
          disabled={disabled || isLast}
          onClick={onMoveDown}
          title={messages.settings.menuForm.moveDown}
          type="button"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>
      <button
        aria-pressed={enabled}
        className={`relative h-6 w-12 shrink-0 rounded-full shadow-inner transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
          enabled ? 'bg-accent' : 'bg-surface-muted'
        }`}
        disabled={disabled}
        onClick={() => onToggle(!enabled)}
        type="button"
      >
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-surface shadow-sm transition-all ${
            enabled ? 'right-1' : 'left-1'
          }`}
        />
      </button>
    </div>
  );
}
