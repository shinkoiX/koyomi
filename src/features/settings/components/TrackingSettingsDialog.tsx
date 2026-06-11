import {motion} from 'motion/react';
import {X} from 'lucide-react';

import type {TrackingSettings} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

export function TrackingSettingsDialog({
  isSaving,
  onClose,
  onDownloadConcurrencyChange,
  onDownloadIntervalMsChange,
  onSubmit,
  onUpdateIntervalMinutesChange,
  settingsDraft,
}: {
  isSaving: boolean;
  onClose: () => void;
  onDownloadConcurrencyChange: (value: number) => void;
  onDownloadIntervalMsChange: (value: number) => void;
  onSubmit: () => void;
  onUpdateIntervalMinutesChange: (value: number) => void;
  settingsDraft: TrackingSettings;
}) {
  return (
    <motion.div
      animate={{opacity: 1}}
      className={themeClasses.dialogBackdropStrong}
      exit={{opacity: 0}}
      initial={{opacity: 0}}
      onClick={onClose}
    >
      <motion.div
        animate={{opacity: 1, scale: 1, y: 0}}
        className={themeClasses.dialogPanel}
        exit={{opacity: 0, scale: 0.95, y: 20}}
        initial={{opacity: 0, scale: 0.95, y: 20}}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-8 flex items-center justify-between">
          <h3 className="text-2xl font-bold text-fg-primary">{messages.settings.trackingForm.settingsTitle}</h3>
          <button
            className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
            onClick={onClose}
            title={messages.common.close}
            type="button"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          className="space-y-6"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <TrackingNumberField
            label={messages.settings.trackingForm.updateIntervalMinutes}
            min={1}
            onChange={onUpdateIntervalMinutesChange}
            value={settingsDraft.updateIntervalMinutes}
          />
          <TrackingNumberField
            label={messages.settings.trackingForm.downloadIntervalMs}
            min={0}
            onChange={onDownloadIntervalMsChange}
            value={settingsDraft.downloadIntervalMs}
          />
          <TrackingNumberField
            label={messages.settings.trackingForm.downloadConcurrency}
            min={1}
            onChange={onDownloadConcurrencyChange}
            value={settingsDraft.downloadConcurrency}
          />

          <div className="mt-10 flex justify-end gap-3">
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
              type="submit"
            >
              {isSaving ? messages.settings.trackingForm.saving : messages.common.save}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

function TrackingNumberField({
  label,
  min,
  onChange,
  value,
}: {
  label: string;
  min: number;
  onChange: (value: number) => void;
  value: number;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-fg-secondary">{label}</label>
      <input
        className={themeClasses.formInput}
        min={min}
        onChange={(event) => onChange(Number.parseInt(event.target.value, 10))}
        type="number"
        value={value}
      />
    </div>
  );
}
