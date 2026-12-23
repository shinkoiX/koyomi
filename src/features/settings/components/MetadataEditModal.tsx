import {AnimatePresence, motion} from 'motion/react';
import {X} from 'lucide-react';

import type {BookMetadataSnapshot, MetadataBookItem} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {InlineNotice} from './SettingsPrimitives';

interface MetadataEditModalProps {
  book: MetadataBookItem | null;
  draft: BookMetadataSnapshot;
  error: string | null;
  isSaving: boolean;
  onChange: (key: keyof BookMetadataSnapshot, value: string) => void;
  onClose: () => void;
  onSave: () => Promise<void> | void;
}

export function MetadataEditModal({
  book,
  draft,
  error,
  isSaving,
  onChange,
  onClose,
  onSave,
}: MetadataEditModalProps) {
  return (
    <AnimatePresence>
      {book ? (
        <motion.div
          animate={{opacity: 1}}
          className={themeClasses.dialogBackdrop}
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
              <h3 className="text-2xl font-bold text-fg-primary">{messages.settings.metadataForm.editTitle}</h3>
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
                void onSave();
              }}
            >
              <ReadonlyField label={messages.settings.metadataForm.fileName} value={book.fileName} />
              <ReadonlyField label={messages.settings.metadataForm.filePath} value={book.storedPath} />
              {book.companionFields?.length ? (
                <ReadonlyField label={messages.settings.metadataForm.companionFields} value={book.companionFields.join(', ')} />
              ) : null}

              <MetadataTextField
                label={messages.settings.metadataForm.columnTitle}
                onChange={(value) => onChange('title', value)}
                value={draft.title}
              />
              <MetadataTextField
                label={messages.settings.metadataForm.columnAuthor}
                onChange={(value) => onChange('author', value)}
                value={draft.author}
              />
              <MetadataTextField
                label={messages.settings.metadataForm.columnPublisher}
                onChange={(value) => onChange('publisher', value)}
                value={draft.publisher}
              />
              <MetadataTextField
                label={messages.settings.metadataForm.columnPublishedAt}
                onChange={(value) => onChange('publishedAt', value)}
                value={draft.publishedAt}
              />
              {book.shelfBookType === 'NovelWeb' ? null : (
                <MetadataTextField
                  label={messages.settings.metadataForm.columnIsbn}
                  onChange={(value) => onChange('isbn', value)}
                  value={draft.isbn}
                />
              )}
              <MetadataTextField
                label={messages.settings.metadataForm.columnSerialUrl}
                onChange={(value) => onChange('serialUrl', value)}
                value={draft.serialUrl}
              />
              {book.shelfBookType === 'NovelWeb' ? (
                <>
                  <MetadataTextField
                    label={messages.settings.metadataForm.columnSerialStartedAt}
                    onChange={(value) => onChange('serialStartedAt', value)}
                    value={draft.serialStartedAt}
                  />
                  <MetadataTextField
                    label={messages.settings.metadataForm.columnSerialUpdatedAt}
                    onChange={(value) => onChange('serialUpdatedAt', value)}
                    value={draft.serialUpdatedAt}
                  />
                </>
              ) : null}
              <MetadataTextField
                label={messages.settings.metadataForm.columnLanguage}
                onChange={(value) => onChange('language', value)}
                value={draft.language}
              />
              <MetadataTextField
                label={messages.settings.metadataForm.cover}
                onChange={(value) => onChange('cover', value)}
                value={draft.cover}
              />
              <MetadataTextField
                label={messages.settings.metadataForm.coverThumbnail}
                onChange={(value) => onChange('coverThumbnail', value)}
                value={draft.coverThumbnail}
              />
              <div>
                <label className="mb-2 block text-sm font-medium text-fg-secondary">
                  {messages.settings.metadataForm.columnDescription}
                </label>
                <textarea
                  className="min-h-28 w-full resize-y rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-sm text-fg-primary outline-none transition-all focus:bg-surface focus:ring-2 focus:ring-accent"
                  onChange={(event) => onChange('description', event.target.value)}
                  value={draft.description}
                />
              </div>

              {error ? <InlineNotice>{error}</InlineNotice> : null}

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
                  {isSaving ? messages.settings.metadataForm.saving : messages.common.save}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function ReadonlyField({label, value}: {label: string; value: string}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-fg-secondary">{label}</label>
      <p className="break-all text-sm leading-6 text-fg-primary">{value || messages.settings.metadataForm.emptyValue}</p>
    </div>
  );
}

function MetadataTextField({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-fg-secondary">{label}</label>
      <input
        className={themeClasses.formInput}
        onChange={(event) => onChange(event.target.value)}
        type="text"
        value={value}
      />
    </div>
  );
}
