import {motion} from 'motion/react';
import {X} from 'lucide-react';

import type {PluginDescriptor, Shelf} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

export function TrackingAddSubscriptionDialog({
  draftShelfId,
  draftUrl,
  isSaving,
  onClose,
  onDraftShelfIdChange,
  onDraftUrlChange,
  onSubmit,
  plugin,
  shelves,
}: {
  draftShelfId: string;
  draftUrl: string;
  isSaving: boolean;
  onClose: () => void;
  onDraftShelfIdChange: (value: string) => void;
  onDraftUrlChange: (value: string) => void;
  onSubmit: () => void;
  plugin: PluginDescriptor;
  shelves: Shelf[];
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
          <h3 className="text-2xl font-bold text-fg-primary">{messages.settings.trackingForm.addTitle}</h3>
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
          <div>
            <label className="mb-2 block text-sm font-medium text-fg-secondary">
              {plugin.trackingUrlLabel ?? messages.settings.trackingForm.url}
            </label>
            <input
              className={themeClasses.formInput}
              onChange={(event) => onDraftUrlChange(event.target.value)}
              placeholder={plugin.trackingUrlPlaceholder ?? messages.settings.trackingForm.urlPlaceholder}
              type="url"
              value={draftUrl}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-fg-secondary">
              {messages.settings.trackingForm.shelf}
            </label>
            <select
              className={themeClasses.formInput}
              onChange={(event) => onDraftShelfIdChange(event.target.value)}
              value={draftShelfId}
            >
              {shelves.map((shelf) => (
                <option key={shelf.id} value={shelf.id}>{shelf.name}</option>
              ))}
            </select>
          </div>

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
              disabled={isSaving || !draftUrl.trim() || !draftShelfId}
              type="submit"
            >
              {isSaving ? messages.settings.trackingForm.saving : messages.common.add}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
