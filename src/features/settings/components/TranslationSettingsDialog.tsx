import {X} from 'lucide-react';

import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {TranslationSettingsDraft} from '../models/translationSettingsDraft';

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
            <select
              className={themeClasses.formInput}
              disabled={isSaving}
              onChange={(event) => {
                onChange({provider: event.target.value === 'deeplx' ? 'deeplx' : 'openai'});
              }}
              value={draft.provider}
            >
              <option value="openai">{messages.settings.menuForm.providerOpenAi}</option>
              <option value="deeplx">{messages.settings.menuForm.providerDeepLx}</option>
            </select>
          </div>

          <TranslationSettingsField
            disabled={isSaving}
            label={draft.provider === 'deeplx' ? messages.settings.menuForm.deeplxUrl : messages.settings.menuForm.openAiBaseUrl}
            onChange={(value) => onChange({baseUrl: value})}
            value={draft.baseUrl}
          />
          {draft.provider === 'openai' ? (
            <TranslationSettingsField
              disabled={isSaving}
              label={messages.settings.menuForm.openAiModel}
              onChange={(value) => onChange({model: value})}
              value={draft.model}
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
          <button
            aria-pressed={draft.fullTextLoggingEnabled}
            className="group flex w-full items-center justify-between gap-4 text-left"
            disabled={isSaving}
            onClick={() => onChange({fullTextLoggingEnabled: !draft.fullTextLoggingEnabled})}
            type="button"
          >
            <span className="text-sm font-medium text-fg-primary">{messages.settings.menuForm.fullTextLogging}</span>
            <span
              className={`relative h-6 w-12 rounded-full shadow-inner transition-colors ${
                draft.fullTextLoggingEnabled ? 'bg-accent' : 'bg-surface-muted'
              }`}
            >
              <span
                className={`absolute top-1 h-4 w-4 rounded-full bg-surface shadow-sm transition-all ${
                  draft.fullTextLoggingEnabled ? 'right-1' : 'left-1'
                }`}
              />
            </span>
          </button>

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
      <select
        className={themeClasses.formInput}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        {targetLanguageOptions.map((option) => (
          <option key={option} value={option}>{option}</option>
        ))}
      </select>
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
