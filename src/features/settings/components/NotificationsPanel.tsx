import {Bell, Check, CheckCheck, RefreshCw, Rss, Trash2, Upload, Database, Library} from 'lucide-react';

import type {NotificationRecord, NotificationSeverity, NotificationType} from '@/features/library/models/types';
import {useNotificationsViewModel} from '@/features/settings/hooks/useNotificationsViewModel';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import {InlineNotice, SectionTitle} from './SettingsPrimitives';

export function NotificationsPanel({
  viewModel,
}: {
  viewModel: ReturnType<typeof useNotificationsViewModel>;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div className="max-w-2xl">
          <SectionTitle>{messages.settings.notificationsTitle}</SectionTitle>
          <p className={`text-sm ${themeClasses.textSecondary}`}>{messages.settings.notificationsDescription}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            className={themeClasses.controlButtonCompact}
            disabled={viewModel.isLoading || viewModel.isUpdating}
            onClick={viewModel.loadNotifications}
            type="button"
          >
            <RefreshCw className={`h-4 w-4 ${viewModel.isLoading ? 'animate-spin' : ''}`} />
            {messages.common.retry}
          </button>
          <button
            className={themeClasses.controlButtonCompact}
            disabled={viewModel.unreadCount === 0 || viewModel.isUpdating}
            onClick={viewModel.markAllRead}
            type="button"
          >
            <CheckCheck className="h-4 w-4" />
            {messages.settings.notificationsForm.markAllRead}
          </button>
          <button
            className={themeClasses.controlButtonCompact}
            disabled={viewModel.readCount === 0 || viewModel.isUpdating}
            onClick={viewModel.deleteRead}
            type="button"
          >
            <Trash2 className="h-4 w-4" />
            {messages.settings.notificationsForm.clearRead}
          </button>
        </div>
      </div>

      {viewModel.errorMessage ? <InlineNotice>{viewModel.errorMessage}</InlineNotice> : null}

      <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface">
        <div className="flex items-center justify-between border-b border-border-subtle bg-surface-muted px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-medium text-fg-primary">
            <Bell className="h-4 w-4 text-fg-tertiary" />
            {messages.settings.notificationsForm.inbox}
          </div>
          <span className={themeClasses.statusBadge}>
            {viewModel.unreadCount} {messages.settings.notificationsForm.unread}
          </span>
        </div>

        {viewModel.isLoading ? (
          <div className={`px-4 py-10 text-center text-sm ${themeClasses.textSecondary}`}>
            {messages.settings.notificationsForm.loading}
          </div>
        ) : null}

        {!viewModel.isLoading && viewModel.notifications.length === 0 ? (
          <div className="px-4 py-10">
            <InlineNotice tone="muted">{messages.settings.notificationsForm.empty}</InlineNotice>
          </div>
        ) : null}

        {!viewModel.isLoading && viewModel.notifications.length > 0 ? (
          <div className="divide-y divide-border-subtle">
            {viewModel.notifications.map((notification) => (
              <div key={notification.id}>
                <NotificationRow
                  isUpdating={viewModel.isUpdating}
                  notification={notification}
                  onMarkRead={viewModel.markRead}
                />
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function NotificationRow({
  isUpdating,
  notification,
  onMarkRead,
}: {
  isUpdating: boolean;
  notification: NotificationRecord;
  onMarkRead: (notificationId: string) => void;
}) {
  const Icon = getNotificationTypeIcon(notification.type);
  const isUnread = notification.readAt === '';

  return (
    <div className={`flex gap-4 px-4 py-4 ${isUnread ? 'bg-accent-soft/30' : ''}`}>
      <div className={`mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${getSeverityClassName(notification.severity)}`}>
        <Icon className="h-5 w-5" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-sm font-semibold text-fg-primary">{notification.title}</h3>
              {isUnread ? (
                <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-surface">
                  {messages.settings.notificationsForm.new}
                </span>
              ) : null}
            </div>
            <p className={`mt-1 text-sm ${themeClasses.textSecondary}`}>{notification.message}</p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className={`text-xs ${themeClasses.textTertiary}`}>{formatNotificationTime(notification.createdAt)}</span>
            {isUnread ? (
              <button
                className="rounded-full p-2 text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg-primary disabled:cursor-not-allowed disabled:opacity-50"
                disabled={isUpdating}
                onClick={() => onMarkRead(notification.id)}
                title={messages.settings.notificationsForm.markRead}
                type="button"
              >
                <Check className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function getNotificationTypeIcon(type: NotificationType) {
  if (type === 'metadata-scrape') {
    return Database;
  }

  if (type === 'shelf-upload') {
    return Upload;
  }

  if (type === 'tracking-update') {
    return Rss;
  }

  return Library;
}

function getSeverityClassName(severity: NotificationSeverity) {
  if (severity === 'success') {
    return 'bg-success-soft text-success';
  }

  if (severity === 'error') {
    return 'bg-danger-soft text-danger';
  }

  if (severity === 'warning') {
    return 'bg-accent-soft text-accent';
  }

  return 'bg-surface-muted text-fg-secondary';
}

function formatNotificationTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}
