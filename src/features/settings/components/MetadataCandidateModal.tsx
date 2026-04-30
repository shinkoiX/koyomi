import {AnimatePresence, motion} from 'motion/react';
import {Check, Search, X} from 'lucide-react';

import type {MetadataBookItem, MetadataScrapeCandidate} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {InlineNotice} from './SettingsPrimitives';

interface MetadataCandidateModalProps {
  book: MetadataBookItem | null;
  candidates: MetadataScrapeCandidate[];
  draft: {author: string; isbn: string; title: string};
  error: string | null;
  isApplying: boolean;
  isSearching: boolean;
  onApply: (candidate: MetadataScrapeCandidate) => Promise<void> | void;
  onChange: (key: 'author' | 'isbn' | 'title', value: string) => void;
  onClose: () => void;
  onSearch: () => Promise<void> | void;
}

export function MetadataCandidateModal({
  book,
  candidates,
  draft,
  error,
  isApplying,
  isSearching,
  onApply,
  onChange,
  onClose,
  onSearch,
}: MetadataCandidateModalProps) {
  const isBusy = isSearching || isApplying;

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
            className={`${themeClasses.dialogPanel} max-w-5xl`}
            exit={{opacity: 0, scale: 0.95, y: 20}}
            initial={{opacity: 0, scale: 0.95, y: 20}}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-8 flex items-center justify-between">
              <h3 className="text-2xl font-bold text-fg-primary">{messages.settings.metadataForm.candidateTitle}</h3>
              <button
                className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
                disabled={isBusy}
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
                void onSearch();
              }}
            >
              <div className="space-y-4">
                <ReadonlyField label={messages.settings.metadataForm.fileName} value={book.fileName} />
                <ReadonlyField label={messages.settings.metadataForm.filePath} value={book.storedPath} />
              </div>

              <div className="space-y-4">
                <CandidateTextField
                  label={messages.settings.metadataForm.columnTitle}
                  onChange={(value) => onChange('title', value)}
                  value={draft.title}
                />
                <CandidateTextField
                  label={messages.settings.metadataForm.columnAuthor}
                  onChange={(value) => onChange('author', value)}
                  value={draft.author}
                />
                <CandidateTextField
                  label={messages.settings.metadataForm.columnIsbn}
                  onChange={(value) => onChange('isbn', value)}
                  value={draft.isbn}
                />
              </div>

              <div className="flex justify-end">
                <button className={themeClasses.dialogActionPrimary} disabled={isBusy} type="submit">
                  <Search className="h-4 w-4" />
                  {isSearching ? messages.settings.metadataForm.searchingCandidates : messages.settings.metadataForm.searchCandidates}
                </button>
              </div>
            </form>

            {error ? <div className="mt-6"><InlineNotice>{error}</InlineNotice></div> : null}

            <div className="mt-6 overflow-hidden rounded-2xl border border-border-subtle">
              <div className="grid grid-cols-[minmax(220px,1.4fr)_minmax(160px,0.9fr)_minmax(120px,0.7fr)_minmax(120px,0.7fr)_96px] border-b border-border-subtle bg-surface-muted px-4 py-3 text-xs font-semibold uppercase text-fg-tertiary">
                <span>{messages.settings.metadataForm.columnTitle}</span>
                <span>{messages.settings.metadataForm.columnAuthor}</span>
                <span>{messages.settings.metadataForm.columnPublisher}</span>
                <span>{messages.settings.metadataForm.columnIsbn}</span>
                <span className="text-right">{messages.settings.metadataForm.actionColumn}</span>
              </div>
              <div className="max-h-96 overflow-auto">
                {candidates.length === 0 ? (
                  <p className={`px-4 py-10 text-center text-sm ${themeClasses.textSecondary}`}>
                    {isSearching ? messages.settings.metadataForm.searchingCandidates : messages.settings.metadataForm.noCandidates}
                  </p>
                ) : candidates.map((candidate) => (
                  <div
                    className="grid grid-cols-[minmax(220px,1.4fr)_minmax(160px,0.9fr)_minmax(120px,0.7fr)_minmax(120px,0.7fr)_96px] gap-4 border-b border-border-subtle px-4 py-4 last:border-b-0"
                    key={`${candidate.sourceId}:${candidate.externalId}`}
                  >
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-sm font-semibold text-fg-primary" title={candidate.metadata.title}>
                        {candidate.metadata.title || messages.settings.metadataForm.emptyValue}
                      </p>
                      <p className={`mt-1 line-clamp-2 text-xs ${themeClasses.textSecondary}`} title={candidate.metadata.description}>
                        {candidate.metadata.publishedAt || messages.settings.metadataForm.emptyValue}
                        {candidate.metadata.description ? ` · ${candidate.metadata.description}` : ''}
                      </p>
                    </div>
                    <CandidateValue value={candidate.metadata.author} />
                    <CandidateValue value={candidate.metadata.publisher} />
                    <CandidateValue value={candidate.metadata.isbn} />
                    <div className="flex flex-col items-end gap-2">
                      <span className="text-xs font-medium text-fg-tertiary">
                        {Math.round(candidate.confidence * 100)}%
                      </span>
                      <button
                        className={themeClasses.controlButtonPrimaryCompact}
                        disabled={isBusy}
                        onClick={() => void onApply(candidate)}
                        type="button"
                      >
                        <Check className="h-4 w-4" />
                        {messages.settings.metadataForm.applyCandidate}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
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

function CandidateTextField({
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

function CandidateValue({value}: {value: string}) {
  return (
    <p className="line-clamp-2 min-w-0 text-sm text-fg-primary" title={value}>
      {value || messages.settings.metadataForm.emptyValue}
    </p>
  );
}
