import {InvalidSubscriptionTrackingError, type KoyomiPlugin} from '../pluginContracts.js';
import {resolveStoredShelfPath} from '../../pathUtils.js';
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
    download: async ({settings, shelf, subscription}) => {
      const book = await downloadKakuyomuWork(subscription.externalUrl, {
        concurrency: settings.downloadConcurrency,
        delayMs: settings.downloadIntervalMs,
      });
      const outputPath = await writeKakuyomuEpub(book, resolveStoredShelfPath(shelf.uploadsPath));

      return {outputPath};
    },
    getSettings: getKakuyomuTrackingSettings,
    id: kakuyomuPluginId,
    name: 'Kakuyomu Tracking',
    parseSettingsInput: parseKakuyomuTrackingSettingsInput,
    resolveTarget: ({title, url}) => resolveKakuyomuSubscriptionSource({title, url}),
    updateSettings: updateKakuyomuTrackingSettings,
    update: updateKakuyomuSubscription,
    updateEnabled: ({enabled, subscription}) => ({
      ...subscription,
      enabled,
    }),
  },
};
