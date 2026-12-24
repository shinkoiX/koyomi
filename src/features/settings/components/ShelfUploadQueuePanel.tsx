import {X} from 'lucide-react';

import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {
  formatUploadFileSize,
  formatUploadPercent,
  type UploadBatchItem,
  type UploadBatchSummary,
} from '../models/shelfUpload';

import {InlineNotice} from './SettingsPrimitives';

interface ShelfUploadQueuePanelProps {
  isUploading: boolean;
  onDismiss: () => void;
  summary: UploadBatchSummary;
  uploadBatch: UploadBatchItem[];
}

export function ShelfUploadQueuePanel({
  isUploading,
  onDismiss,
  summary,
  uploadBatch,
}: ShelfUploadQueuePanelProps) {
  return (
    <aside className="flex h-full min-h-0 flex-col border-t border-border-subtle bg-surface p-4 md:border-l md:border-t-0 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <InlineNotice tone={summary.tone}>
          <div className="font-semibold">
            {isUploading
              ? messages.settings.shelfUpload.progressTitle
              : summary.failedCount > 0
                ? messages.settings.shelfUpload.summaryTitle
                : messages.settings.shelfUpload.completeTitle}
          </div>
          <div className="mt-2 text-sm">
            {summary.successCount} {messages.settings.shelfUpload.successCountLabel} · {summary.skippedCount}{' '}
            {messages.settings.shelfUpload.skippedCountLabel} · {summary.failedCount}{' '}
            {messages.settings.shelfUpload.failedCountLabel} · {summary.remainingCount}{' '}
            {messages.settings.shelfUpload.remainingCountLabel}
          </div>
          {isUploading ? (
            <div className="mt-3">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span>{messages.settings.shelfUpload.overallProgress}</span>
                <span>
                  {formatUploadFileSize(summary.transferredBytes)} / {formatUploadFileSize(summary.totalBytes)} ·{' '}
                  {formatUploadPercent(summary.uploadProgress)}
                </span>
              </div>
              <ProgressBar progress={summary.uploadProgress} />
            </div>
          ) : null}
        </InlineNotice>

        {!isUploading ? (
          <button
            className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-secondary"
            onClick={onDismiss}
            title={messages.common.close}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto pr-1 md:mt-4 md:space-y-3">
        {uploadBatch.map((item, index) => (
          <div
            key={`${item.sourcePath}-${item.size}-${index}`}
            className="rounded-2xl border border-border-subtle bg-surface-muted px-3 py-2.5 md:px-4 md:py-3"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-fg-primary" title={item.sourcePath}>{item.sourcePath}</div>
                <div className="mt-1 text-xs text-fg-secondary">
                  {messages.settings.shelfUpload.sizeLabel}: {formatUploadFileSize(item.size)}
                </div>
                {item.storedPath ? (
                  <div className="mt-1 truncate text-xs text-fg-secondary" title={item.storedPath}>
                    {item.status === 'skipped'
                      ? messages.settings.shelfUpload.existingAtLabel
                      : messages.settings.shelfUpload.savedToLabel}: {item.storedPath}
                  </div>
                ) : null}
                {item.error ? <div className={`mt-1 text-xs ${themeClasses.errorText}`}>{item.error}</div> : null}
                {shouldShowProgress(item) ? (
                  <div className="mt-2">
                    <div className="flex items-center justify-between gap-3 text-xs text-fg-tertiary">
                      <span>
                        {formatUploadFileSize(Math.min(item.uploadedBytes, item.size))} /{' '}
                        {formatUploadFileSize(item.size)}
                      </span>
                      <span>{formatUploadPercent(item.uploadProgress)}</span>
                    </div>
                    <ProgressBar progress={item.uploadProgress} />
                  </div>
                ) : null}
              </div>

              <div className="shrink-0 text-right text-xs font-medium text-fg-secondary">
                {item.status === 'uploading' ? getUploadingStatus(item) : null}
                {item.status === 'success' ? messages.settings.shelfUpload.successStatus : null}
                {item.status === 'skipped' ? messages.settings.shelfUpload.skippedStatus : null}
                {item.status === 'failed' ? messages.settings.shelfUpload.failedStatus : null}
              </div>
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}

function shouldShowProgress(item: UploadBatchItem) {
  return item.status === 'uploading' || item.uploadProgress > 0;
}

function getUploadingStatus(item: UploadBatchItem) {
  if (item.uploadAttempt > 1) {
    return messages.settings.shelfUpload.retryingStatus(item.uploadAttempt, item.maxUploadAttempts);
  }

  return messages.settings.shelfUpload.uploadingStatus;
}

function ProgressBar({progress}: {progress: number}) {
  return (
    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface">
      <div
        className="h-full rounded-full bg-accent-vivid transition-[width] duration-150"
        style={{width: formatUploadPercent(progress)}}
      />
    </div>
  );
}
