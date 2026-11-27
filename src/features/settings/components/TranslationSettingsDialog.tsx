import {Trash2, X} from 'lucide-react';

import {DropdownSelect} from '@/components/shared/DropdownSelect';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {
  isLlmTranslationProvider,
  removeTranslationDraftModel,
  updateTranslationDraftModel,
  type TranslationSettingsDraft,
} from '../models/translationSettingsDraft';

interface TranslationSettingsDialogProps {
  apiKeyConfigured: boolean;
  draft: TranslationSettingsDraft;
  errorMessage: string | null;
  isSaving: boolean;
  onChange: (nextDraft: Partial<TranslationSettingsDraft>) => void;
  onClose: () => void;
  onSave: () => void;
}

const targetLanguageOptions = ['ZH', 'EN', 'JA', 'KO', 'FR', 'DE', 'ES', 'IT', 'PT', 'RU'];

export function TranslationSettingsDialog({
  apiKeyConfigured,
  draft,
  errorMessage,
  isSaving,
  onChange,
  onClose,
  onSave,
}: TranslationSettingsDialogProps) {
  return (
    <div className={themeClasses.dialogBackdrop}>
      <div className={themeClasses.dialogPanel}>
        <div className="mb-6 flex items-center justify-between gap-4">
          <h3 className="text-xl font-semibold text-fg-primary">{messages.settings.menuForm.translationSettingsTitle}</h3>
          <button
            className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
            onClick={onClose}
            title={messages.common.close}
            type="button"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-fg-secondary">{messages.settings.menuForm.provider}</label>
            <DropdownSelect
              disabled={isSaving}
              onChange={(value) => {
                const provider: TranslationSettingsDraft['provider'] = value === 'deeplx'
                  ? 'deeplx'
                  : value === 'gemini'
                    ? 'gemini'
                    : 'openai';
                onChange({provider});
              }}
              options={[
                {label: messages.settings.menuForm.providerOpenAi, value: 'openai'},
                {label: messages.settings.menuForm.providerGemini, value: 'gemini'},
                {label: messages.settings.menuForm.providerDeepLx, value: 'deeplx'},
              ]}
              value={draft.provider}
            />
          </div>

          <TranslationSettingsField
            disabled={isSaving}
            label={draft.provider === 'deeplx' ? messages.settings.menuForm.deeplxUrl : messages.settings.menuForm.openAiBaseUrl}
            onChange={(value) => onChange({baseUrl: value})}
            placeholder={draft.provider === 'gemini' ? messages.settings.menuForm.geminiBaseUrlPlaceholder : ''}
            value={draft.baseUrl}
          />
          {isLlmTranslationProvider(draft.provider) ? (
            <TranslationModelsField
              disabled={isSaving}
              draft={draft}
              onChange={onChange}
            />
          ) : (
            <TargetLanguageSelect
              disabled={isSaving}
              onChange={(targetLang) => onChange({targetLang})}
              value={draft.targetLang}
            />
          )}
          <TranslationSettingsField
            disabled={isSaving}
            label={draft.provider === 'deeplx' ? messages.settings.menuForm.deeplxApiKey : messages.settings.menuForm.openAiApiKey}
            onChange={(value) => onChange({apiKey: value})}
            placeholder={apiKeyConfigured ? messages.settings.menuForm.openAiApiKeyConfigured : ''}
            type="password"
            value={draft.apiKey}
          />
          {errorMessage ? <p className={`text-sm ${themeClasses.errorText}`}>{errorMessage}</p> : null}
        </div>

        <div className="mt-8 flex justify-end gap-3">
          <button
            className={themeClasses.dialogActionSecondary}
            disabled={isSaving}
            onClick={onClose}
            type="button"
          >
            {messages.common.cancel}
          </button>
          <button
            className={themeClasses.dialogActionPrimary}
            disabled={isSaving}
            onClick={onSave}
            type="button"
          >
            {messages.common.save}
          </button>
        </div>
      </div>
    </div>
  );
}

function TranslationModelsField({
  disabled,
  draft,
  onChange,
}: {
  disabled: boolean;
  draft: TranslationSettingsDraft;
  onChange: (nextDraft: Partial<TranslationSettingsDraft>) => void;
}) {
  const defaultModelOptions = draft.models
    .filter((model) => model.trim() !== '')
    .filter((model, index, models) => models.indexOf(model) === index)
    .map((model) => ({label: model, value: model}));

  return (
    <div className="space-y-4">
      <div>
        <label className="mb-2 block text-sm font-medium text-fg-secondary">
          {messages.settings.menuForm.openAiModels}
        </label>
        <div className="space-y-2">
          {draft.models.map((model, index) => (
            <div className="flex items-center gap-2" key={index}>
              <input
                aria-label={`${messages.settings.menuForm.openAiModels} ${index + 1}`}
                className={themeClasses.formInput}
                disabled={disabled}
                onChange={(event) => {
                  const nextDraft = updateTranslationDraftModel(draft, index, event.target.value);
                  onChange({
                    defaultModel: nextDraft.defaultModel,
                    models: nextDraft.models,
                  });
                }}
                placeholder={messages.settings.menuForm.openAiModelPlaceholder}
                spellCheck={false}
                type="text"
                value={model}
              />
              <button
                aria-label={messages.settings.menuForm.removeModel}
                className="rounded-xl p-3 text-fg-tertiary transition-colors hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
                disabled={disabled || draft.models.length === 1}
                onClick={() => {
                  const nextDraft = removeTranslationDraftModel(draft, index);
                  onChange({
                    defaultModel: nextDraft.defaultModel,
                    models: nextDraft.models,
                  });
                }}
                type="button"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <button
          className={`${themeClasses.controlButtonCompact} mt-2`}
          disabled={disabled}
          onClick={() => onChange({models: [...draft.models, '']})}
          type="button"
        >
          {messages.settings.menuForm.addModel}
        </button>
      </div>
      <div>
        <label className="mb-2 block text-sm font-medium text-fg-secondary">
          {messages.settings.menuForm.defaultModel}
        </label>
        <DropdownSelect
          disabled={disabled || defaultModelOptions.length === 0}
          onChange={(defaultModel) => onChange({defaultModel})}
          options={defaultModelOptions}
          placeholder={messages.settings.menuForm.selectDefaultModel}
          value={draft.defaultModel}
        />
      </div>
    </div>
  );
}

function TargetLanguageSelect({
  disabled,
  onChange,
  value,
}: {
  disabled: boolean;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-fg-secondary">{messages.settings.menuForm.targetLanguage}</label>
      <DropdownSelect
        disabled={disabled}
        onChange={onChange}
        options={targetLanguageOptions.map((option) => ({label: option, value: option}))}
        value={value}
      />
    </div>
  );
}

function TranslationSettingsField({
  disabled,
  label,
  onChange,
  placeholder = '',
  type = 'text',
  value,
}: {
  disabled: boolean;
  label: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: 'password' | 'text';
  value: string;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-fg-secondary">{label}</label>
      <input
        className={themeClasses.formInput}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        spellCheck={false}
        type={type}
        value={value}
      />
    </div>
  );
}
