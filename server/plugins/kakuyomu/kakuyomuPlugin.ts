import {
  InvalidSubscriptionTrackingError,
  type KoyomiPlugin,
  type TrackingNotificationInput,
} from '../pluginContracts.js';
import type {TrackingSubscriptionRecord} from '../../types.js';
import {resolveAllowedStoredLibraryPath} from '../../library/libraryPathPolicy.js';
import {downloadKakuyomuWork} from './kakuyomuDownloader.js';
import {writeKakuyomuEpub} from './kakuyomuEpubWriter.js';
import {
  KakuyomuTitleFetchError,
  fetchKakuyomuWorkTitle,
  resolveKakuyomuSubscriptionSource,
} from './kakuyomuRequests.js';
import {parseKakuyomuWorkUrl} from './kakuyomuUrl.js';
import {
  getKakuyomuTrackingSettings,
  parseKakuyomuTrackingSettingsInput,
  updateKakuyomuTrackingSettings,
} from './kakuyomuTrackingSettingsRepository.js';
import {
  checkKakuyomuUpdate,
  updateKakuyomuSubscription,
} from './kakuyomuIncrementalUpdater.js';

export const kakuyomuPluginId = 'kakuyomu';

export class InvalidKakuyomuTrackingUrlError extends InvalidSubscriptionTrackingError {
  constructor() {
    super('Enter a valid Kakuyomu work URL.');
    this.name = 'InvalidKakuyomuTrackingUrlError';
  }
}

export {KakuyomuTitleFetchError};

export const kakuyomuPlugin: KoyomiPlugin = {
  builtIn: false,
  capabilities: ['subscription-tracking'],
  category: 'reader',
  description: 'Tracks registered Kakuyomu web novels for future update checks.',
  id: kakuyomuPluginId,
  locked: false,
  name: 'Kakuyomu Tracking',
  subscriptionTracking: {
    add: async ({url}) => {
      const parsedUrl = parseKakuyomuWorkUrl(url);

      if (!parsedUrl) {
        throw new InvalidKakuyomuTrackingUrlError();
      }

      return {
        ...parsedUrl,
        title: await fetchKakuyomuWorkTitle(parsedUrl.externalUrl),
      };
    },
    checkForUpdate: checkKakuyomuUpdate,
    download: async ({onProgress, settings, shelf, subscription}) => {
      const book = await downloadKakuyomuWork(subscription.externalUrl, {
        concurrency: settings.downloadConcurrency,
        delayMs: settings.downloadIntervalMs,
        onProgress,
      });
      const outputPath = await writeKakuyomuEpub(
        book,
        resolveAllowedStoredLibraryPath(shelf.uploadsPath),
      );

      return {outputPath};
    },
    formatNotification: formatKakuyomuTrackingNotification,
    getSettings: getKakuyomuTrackingSettings,
    id: kakuyomuPluginId,
    name: 'Kakuyomu Tracking',
    parseSettingsInput: parseKakuyomuTrackingSettingsInput,
    resolveTarget: ({title, url}) => resolveKakuyomuSubscriptionSource({title, url}),
    urlLabel: 'Kakuyomu URL',
    urlPlaceholder: 'https://kakuyomu.jp/works/...',
    updateSettings: updateKakuyomuTrackingSettings,
    update: updateKakuyomuSubscription,
    updateEnabled: ({enabled, subscription}) => ({
      ...subscription,
      enabled,
    }),
  },
};

function formatKakuyomuTrackingNotification(input: TrackingNotificationInput) {
  if (input.kind === 'auto-registered') {
    return {
      data: createKakuyomuTrackingNotificationData(input.subscription),
      message: `Tracking was enabled for ${input.subscription.shelfName}.`,
      relatedId: `registered:${input.subscription.id}`,
      severity: 'info' as const,
      title: `Kakuyomu tracking registered: ${input.subscription.title}`,
    };
  }

  if (input.kind === 'update-completed') {
    return {
      data: {
        ...createKakuyomuTrackingNotificationData(input.subscription),
        downloadedEpisodeCount: input.downloadedEpisodeCount,
        jobId: input.jobId,
        outputPath: input.outputPath,
      },
      message: `${input.downloadedEpisodeCount} new episodes downloaded.`,
      relatedId: input.jobId,
      severity: 'success' as const,
      title: `Kakuyomu updated: ${input.subscription.title}`,
    };
  }

  if (input.kind === 'download-completed') {
    return {
      data: {
        ...createKakuyomuTrackingNotificationData(input.subscription),
        jobId: input.jobId,
        outputPath: input.outputPath,
      },
      message: 'Full book download completed.',
      relatedId: input.jobId,
      severity: 'success' as const,
      title: `Kakuyomu downloaded: ${input.subscription.title}`,
    };
  }

  if (input.kind === 'download-failed') {
    return {
      data: {
        ...createKakuyomuTrackingNotificationData(input.subscription),
        error: input.error,
        jobId: input.jobId,
      },
      message: input.error,
      relatedId: input.jobId,
      severity: 'error' as const,
      title: `Kakuyomu download failed: ${input.subscription.title}`,
    };
  }

  return {
    data: {
      ...createKakuyomuTrackingNotificationData(input.subscription),
      error: input.error,
      failureCount: input.failureCount,
    },
    message: `${input.failureCount} consecutive update checks failed. Last error: ${input.error}`,
    relatedId: `check-failed:${input.subscription.id}`,
    severity: 'warning' as const,
    title: `Kakuyomu check failed: ${input.subscription.title}`,
  };
}

function createKakuyomuTrackingNotificationData(subscription: TrackingSubscriptionRecord) {
  return {
    bookId: subscription.bookId,
    externalId: subscription.externalId,
    externalUrl: subscription.externalUrl,
    pluginId: subscription.pluginId,
    shelfId: subscription.shelfId,
    shelfName: subscription.shelfName,
    subscriptionId: subscription.id,
    title: subscription.title,
  };
}
