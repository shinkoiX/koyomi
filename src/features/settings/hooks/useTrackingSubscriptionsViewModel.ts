import {useEffect, useState} from 'react';

import type {
  PluginDescriptor,
  Shelf,
  TrackingDownloadJob,
  TrackingSettings,
  TrackingSubscription,
} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

interface UseTrackingSubscriptionsViewModelOptions {
  onCatalogRefresh: () => Promise<void>;
  plugin: PluginDescriptor;
}

export function useTrackingSubscriptionsViewModel({
  onCatalogRefresh,
  plugin,
}: UseTrackingSubscriptionsViewModelOptions) {
  const [subscriptions, setSubscriptions] = useState<TrackingSubscription[]>([]);
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isSettingsDialogOpen, setIsSettingsDialogOpen] = useState(false);
  const [draftUrl, setDraftUrl] = useState('');
  const [draftShelfId, setDraftShelfId] = useState('');
  const [settingsDraft, setSettingsDraft] = useState<TrackingSettings>({
    downloadConcurrency: 4,
    downloadIntervalMs: 0,
    updateIntervalMinutes: 60,
  });
  const [downloadJobsBySubscriptionId, setDownloadJobsBySubscriptionId] = useState<Record<string, TrackingDownloadJob>>({});

  useEffect(() => {
    let isCancelled = false;

    async function loadTracking() {
      setIsLoading(true);

      try {
        const [payload, settings] = await Promise.all([
          libraryGateway.getPluginTracking(plugin.id),
          libraryGateway.getPluginTrackingSettings(plugin.id),
        ]);

        if (isCancelled) {
          return;
        }

        setSubscriptions(payload.subscriptions);
        setShelves(payload.shelves);
        setDownloadJobsBySubscriptionId(await loadVisibleDownloadJobs(payload.subscriptions));
        setDraftShelfId(payload.shelves[0]?.id ?? '');
        setSettingsDraft(settings);
        setErrorMessage(null);
      } catch (error) {
        if (isCancelled) {
          return;
        }

        setSubscriptions([]);
        setShelves([]);
        setErrorMessage(error instanceof Error ? error.message : messages.settings.trackingForm.loadFailed);
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadTracking();

    return () => {
      isCancelled = true;
    };
  }, [plugin.id]);

  useEffect(() => {
    const activeJobs = (Object.values(downloadJobsBySubscriptionId) as TrackingDownloadJob[])
      .filter((job) => job.status === 'pending' || job.status === 'running');

    if (activeJobs.length === 0) {
      return;
    }

    const intervalId = window.setInterval(() => {
      void pollDownloadJobs(activeJobs).catch((error) => {
        setErrorMessage(error instanceof Error ? error.message : messages.settings.trackingForm.downloadFailed);
      });
    }, 1500);

    return () => window.clearInterval(intervalId);
  }, [downloadJobsBySubscriptionId, plugin.id]);

  function openAddDialog() {
    setDraftUrl('');
    setDraftShelfId((current) => current || shelves[0]?.id || '');
    setIsAddDialogOpen(true);
    setErrorMessage(null);
  }

  function closeAddDialog() {
    if (isSaving) {
      return;
    }

    setIsAddDialogOpen(false);
    setDraftUrl('');
  }

  async function addSubscription() {
    setIsSaving(true);
    setErrorMessage(null);

    try {
      const subscription = await libraryGateway.createTrackingSubscription(plugin.id, {
        shelfId: draftShelfId,
        url: draftUrl,
      });

      setSubscriptions((current) => upsertSubscription(current, subscription));
      if (subscription.lastDownloadJobId) {
        const {job} = await libraryGateway.getTrackingDownloadJob(plugin.id, subscription.lastDownloadJobId);

        setDownloadJobsBySubscriptionId((current) => ({
          ...current,
          [subscription.id]: job,
        }));
      }
      setIsAddDialogOpen(false);
      setDraftUrl('');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : messages.settings.trackingForm.addFailed);
    } finally {
      setIsSaving(false);
    }
  }

  function openSettingsDialog() {
    setIsSettingsDialogOpen(true);
    setErrorMessage(null);
  }

  function closeSettingsDialog() {
    if (isSaving) {
      return;
    }

    setIsSettingsDialogOpen(false);
  }

  async function saveSettings() {
    setIsSaving(true);
    setErrorMessage(null);

    try {
      const savedSettings = await libraryGateway.updatePluginTrackingSettings(plugin.id, settingsDraft);

      setSettingsDraft(savedSettings);
      setIsSettingsDialogOpen(false);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : messages.settings.trackingForm.saveSettingsFailed);
    } finally {
      setIsSaving(false);
    }
  }

  async function toggleSubscription(subscription: TrackingSubscription, enabled: boolean) {
    setSubscriptions((current) => current.map((item) => (
      item.id === subscription.id ? {...item, enabled} : item
    )));
    setErrorMessage(null);

    try {
      const updatedSubscription = await libraryGateway.updateTrackingSubscription(plugin.id, subscription.id, {enabled});

      setSubscriptions((current) => upsertSubscription(current, updatedSubscription));
    } catch (error) {
      setSubscriptions((current) => current.map((item) => (
        item.id === subscription.id ? subscription : item
      )));
      setErrorMessage(error instanceof Error ? error.message : messages.settings.trackingForm.updateFailed);
    }
  }

  async function deleteSubscription(subscription: TrackingSubscription) {
    if (!globalThis.confirm(messages.settings.trackingForm.deleteConfirm)) {
      return;
    }

    setSubscriptions((current) => current.filter((item) => item.id !== subscription.id));
    setDownloadJobsBySubscriptionId((current) => {
      const next = {...current};

      delete next[subscription.id];
      return next;
    });
    setErrorMessage(null);

    try {
      await libraryGateway.deleteTrackingSubscription(plugin.id, subscription.id);
    } catch (error) {
      const payload = await libraryGateway.getPluginTracking(plugin.id);

      setSubscriptions(payload.subscriptions);
      setErrorMessage(error instanceof Error ? error.message : messages.settings.trackingForm.deleteFailed);
    }
  }

  async function startDownload(subscription: TrackingSubscription) {
    setErrorMessage(null);

    try {
      const {job} = await libraryGateway.startTrackingDownload(plugin.id, subscription.id);

      setDownloadJobsBySubscriptionId((current) => ({
        ...current,
        [subscription.id]: job,
      }));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : messages.settings.trackingForm.downloadFailed);
    }
  }

  async function pollDownloadJobs(jobs: TrackingDownloadJob[]) {
    const responses = await Promise.all(jobs.map((job) => libraryGateway.getTrackingDownloadJob(plugin.id, job.id)));
    const hasFinishedJob = responses.some((response) => (
      response.job.status === 'completed' || response.job.status === 'error'
    ));

    setDownloadJobsBySubscriptionId((current) => {
      const next = {...current};

      for (const response of responses) {
        next[response.job.subscriptionId] = response.job;
      }

      return next;
    });

    if (hasFinishedJob) {
      const payload = await libraryGateway.getPluginTracking(plugin.id);

      setSubscriptions(payload.subscriptions);
      setShelves(payload.shelves);
      if (responses.some((response) => response.job.status === 'completed')) {
        await onCatalogRefresh();
      }
    }
  }

  return {
    addSubscription,
    closeAddDialog,
    closeSettingsDialog,
    deleteSubscription,
    downloadJobsBySubscriptionId,
    draftShelfId,
    draftUrl,
    errorMessage,
    isAddDialogOpen,
    isLoading,
    isSaving,
    isSettingsDialogOpen,
    openAddDialog,
    openSettingsDialog,
    saveSettings,
    setDraftShelfId,
    setDraftUrl,
    setSettingsDraft,
    settingsDraft,
    shelves,
    startDownload,
    subscriptions,
    toggleSubscription,
  };
}

async function loadVisibleDownloadJobs(subscriptions: TrackingSubscription[]) {
  const jobSubscriptions = subscriptions.filter((subscription) => (
    subscription.lastDownloadJobId && (
      subscription.lastUpdateStatus === 'download-started' ||
      subscription.lastUpdateStatus === 'error' ||
      (!subscription.bookId && !subscription.enabled)
    )
  ));
  const responses = await Promise.all(jobSubscriptions.map((subscription) => (
    libraryGateway.getTrackingDownloadJob(subscription.pluginId, subscription.lastDownloadJobId)
  )));

  return Object.fromEntries(responses.map(({job}) => [job.subscriptionId, job]));
}

function upsertSubscription(subscriptions: TrackingSubscription[], subscription: TrackingSubscription) {
  const existingIndex = subscriptions.findIndex((item) => item.id === subscription.id);

  if (existingIndex === -1) {
    return [subscription, ...subscriptions];
  }

  return subscriptions.map((item) => (item.id === subscription.id ? subscription : item));
}
