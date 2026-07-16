import {useEffect, useMemo, useState} from 'react';

import type {NotificationRecord} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';
import {toAuthenticatedEventSourceUrl} from '@/features/auth/models/authSession';

export function useNotificationsViewModel() {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    void loadNotifications();
  }, []);

  useEffect(() => {
    const eventSource = new EventSource(toAuthenticatedEventSourceUrl('/api/notifications/events'));
    const handleNotificationsChanged = () => {
      void loadNotifications({silent: true});
    };

    eventSource.addEventListener('notifications-changed', handleNotificationsChanged);

    return () => {
      eventSource.removeEventListener('notifications-changed', handleNotificationsChanged);
      eventSource.close();
    };
  }, []);

  const readCount = useMemo(
    () => notifications.filter((notification) => notification.readAt !== '').length,
    [notifications],
  );

  async function loadNotifications(options: {silent?: boolean} = {}) {
    if (!options.silent) {
      setIsLoading(true);
    }

    try {
      const payload = await libraryGateway.getNotifications();

      setNotifications(payload.notifications);
      setUnreadCount(payload.unreadCount);
      setErrorMessage(null);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : messages.settings.notificationsForm.loadFailed);
    } finally {
      if (!options.silent) {
        setIsLoading(false);
      }
    }
  }

  async function markRead(notificationId: string) {
    setIsUpdating(true);

    try {
      const payload = await libraryGateway.markNotificationRead(notificationId);

      setNotifications((current) => current.map((notification) =>
        notification.id === payload.notification.id ? payload.notification : notification,
      ));
      setUnreadCount((current) => Math.max(0, current - 1));
      setErrorMessage(null);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : messages.settings.notificationsForm.updateFailed);
    } finally {
      setIsUpdating(false);
    }
  }

  async function markAllRead() {
    if (unreadCount === 0) {
      return;
    }

    setIsUpdating(true);

    try {
      await libraryGateway.markAllNotificationsRead();
      const now = new Date().toISOString();

      setNotifications((current) => current.map((notification) => ({
        ...notification,
        readAt: notification.readAt || now,
      })));
      setUnreadCount(0);
      setErrorMessage(null);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : messages.settings.notificationsForm.updateFailed);
    } finally {
      setIsUpdating(false);
    }
  }

  async function deleteRead() {
    if (readCount === 0) {
      return;
    }

    setIsUpdating(true);

    try {
      await libraryGateway.deleteReadNotifications();
      setNotifications((current) => current.filter((notification) => notification.readAt === ''));
      setErrorMessage(null);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : messages.settings.notificationsForm.updateFailed);
    } finally {
      setIsUpdating(false);
    }
  }

  return {
    deleteRead,
    errorMessage,
    isLoading,
    isUpdating,
    loadNotifications,
    markAllRead,
    markRead,
    notifications,
    readCount,
    unreadCount,
  };
}

export type NotificationsViewModel = ReturnType<typeof useNotificationsViewModel>;
