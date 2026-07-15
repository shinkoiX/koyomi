import {
  InvalidSubscriptionTrackingError,
  type KoyomiPlugin,
  type TrackingNotificationInput,
} from '../pluginContracts.js';
import type {TrackingSubscriptionRecord} from '../../types.js';
import {resolveAllowedStoredLibraryPath} from '../../library/libraryPathPolicy.js';
import {downloadSyosetuWork} from './syosetuDownloader.js';
import {writeSyosetuEpub} from './syosetuEpubWriter.js';
import {
  SyosetuTitleFetchError,
  fetchSyosetuWorkTitle,
  resolveSyosetuSubscriptionSource,
} from './syosetuRequests.js';
import {parseSyosetuWorkUrl} from './syosetuUrl.js';
import {
  getSyosetuTrackingSettings,
  parseSyosetuTrackingSettingsInput,
  updateSyosetuTrackingSettings,
} from './syosetuTrackingSettingsRepository.js';
import {
  checkSyosetuUpdate,
  updateSyosetuSubscription,
} from './syosetuIncrementalUpdater.js';

export const syosetuPluginId = 'syosetu';

export class InvalidSyosetuTrackingUrlError extends InvalidSubscriptionTrackingError {
  constructor() {
    super('Enter a valid Syosetu work URL.');
    this.name = 'InvalidSyosetuTrackingUrlError';
  }
}

export {SyosetuTitleFetchError};

export const syosetuPlugin: KoyomiPlugin = {
  builtIn: false,
  capabilities: ['subscription-tracking'],
  category: 'reader',
  description: 'Tracks registered Syosetu web novels for future update checks.',
  id: syosetuPluginId,
  locked: false,
  name: 'Syosetu Tracking',
  subscriptionTracking: {
    add: async ({url}) => {
      const parsedUrl = parseSyosetuWorkUrl(url);

      if (!parsedUrl) {
        throw new InvalidSyosetuTrackingUrlError();
      }

      return {
        ...parsedUrl,
        title: await fetchSyosetuWorkTitle(parsedUrl.externalUrl),
      };
    },
    checkForUpdate: checkSyosetuUpdate,
    download: async ({onProgress, settings, shelf, subscription}) => {
      const book = await downloadSyosetuWork(subscription.externalUrl, {
        concurrency: settings.downloadConcurrency,
        delayMs: settings.downloadIntervalMs,
        onProgress,
      });
      const outputPath = await writeSyosetuEpub(
        book,
        resolveAllowedStoredLibraryPath(shelf.uploadsPath),
      );

      return {outputPath};
    },
    formatNotification: formatSyosetuTrackingNotification,
    getSettings: getSyosetuTrackingSettings,
    id: syosetuPluginId,
    name: 'Syosetu Tracking',
    parseSettingsInput: parseSyosetuTrackingSettingsInput,
    resolveTarget: ({title, url}) => resolveSyosetuSubscriptionSource({title, url}),
    urlLabel: 'Syosetu URL',
    urlPlaceholder: 'https://ncode.syosetu.com/...',
    updateSettings: updateSyosetuTrackingSettings,
    update: updateSyosetuSubscription,
    updateEnabled: ({enabled, subscription}) => ({
      ...subscription,
      enabled,
    }),
  },
};

function formatSyosetuTrackingNotification(input: TrackingNotificationInput) {
  if (input.kind === 'auto-registered') {
    return {
      data: createSyosetuTrackingNotificationData(input.subscription),
      message: `Tracking was enabled for ${input.subscription.shelfName}.`,
      relatedId: `registered:${input.subscription.id}`,
      severity: 'info' as const,
      title: `Syosetu tracking registered: ${input.subscription.title}`,
    };
  }

  if (input.kind === 'update-completed') {
    return {
      data: {
        ...createSyosetuTrackingNotificationData(input.subscription),
        downloadedEpisodeCount: input.downloadedEpisodeCount,
        jobId: input.jobId,
        outputPath: input.outputPath,
      },
      message: `${input.downloadedEpisodeCount} new episodes downloaded.`,
      relatedId: input.jobId,
      severity: 'success' as const,
      title: `Syosetu updated: ${input.subscription.title}`,
    };
  }

  if (input.kind === 'download-completed') {
    return {
      data: {
        ...createSyosetuTrackingNotificationData(input.subscription),
        jobId: input.jobId,
        outputPath: input.outputPath,
      },
      message: 'Full book download completed.',
      relatedId: input.jobId,
      severity: 'success' as const,
      title: `Syosetu downloaded: ${input.subscription.title}`,
    };
  }

  if (input.kind === 'download-failed') {
    return {
      data: {
        ...createSyosetuTrackingNotificationData(input.subscription),
        error: input.error,
        jobId: input.jobId,
      },
      message: input.error,
      relatedId: input.jobId,
      severity: 'error' as const,
      title: `Syosetu download failed: ${input.subscription.title}`,
    };
  }

  return {
    data: {
      ...createSyosetuTrackingNotificationData(input.subscription),
      error: input.error,
      failureCount: input.failureCount,
    },
    message: `${input.failureCount} consecutive update checks failed. Last error: ${input.error}`,
    relatedId: `check-failed:${input.subscription.id}`,
    severity: 'warning' as const,
    title: `Syosetu check failed: ${input.subscription.title}`,
  };
}

function createSyosetuTrackingNotificationData(subscription: TrackingSubscriptionRecord) {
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
