import {listShelves} from '../library/shelfRepository.js';
import {
  listSubscriptionTrackingPlugins,
} from '../pluginRegistry.js';
import type {SubscriptionTrackingPlugin, TrackingSubscriptionSource} from '../plugins/pluginContracts.js';
import {getPluginSettings} from '../settings/pluginSettingsRepository.js';
import type {
  BookRecord,
  CreateTrackingSubscriptionInput,
  ShelfRecord,
  TrackingSettingsRecord,
  TrackingSubscriptionRecord,
  TrackingSubscriptionsPayload,
} from '../types.js';
import {getTrackingDownloadJob} from './trackingDownloadJobRepository.js';
import {createInitialTrackingDownloadJob} from './trackingDownloadService.js';
import {
  InvalidTrackingSubscriptionError,
  TrackingDownloadNotSupportedError,
} from './trackingErrors.js';
import {trackingLogger} from './trackingLogger.js';
import {notifyTrackingAutoRegistered} from './trackingNotifications.js';
import {
  requireTrackingPlugin,
  requireWebNovelShelf,
} from './trackingPluginAccess.js';
import {
  TrackingSubscriptionNotFoundError,
  deleteTrackingSubscriptionById,
  getTrackingSubscriptionById,
  listTrackingSubscriptionsByPluginId,
  updateTrackingSubscriptionEnabled,
  upsertTrackingSubscription,
} from './trackingSubscriptionRepository.js';

export {
  InvalidTrackingSubscriptionError,
  TrackingDownloadNotSupportedError,
  TrackingPluginNotFoundError,
  UnsupportedTrackingShelfError,
} from './trackingErrors.js';
export {
  runTrackingUpdateScan,
  startTrackingUpdateScheduler,
  stopTrackingUpdateScheduler,
} from './trackingUpdateService.js';
export {TrackingSubscriptionNotFoundError};

export function listTrackingSubscriptions(pluginId: string): TrackingSubscriptionsPayload {
  requireTrackingPlugin(pluginId);

  return {
    shelves: listShelves().filter((shelf) => shelf.bookType === 'NovelWeb'),
    subscriptions: listTrackingSubscriptionsByPluginId(pluginId),
  };
}

export function getTrackingSettings(pluginId: string): TrackingSettingsRecord {
  const plugin = requireTrackingPlugin(pluginId);

  if (!plugin.getSettings) {
    throw new TrackingDownloadNotSupportedError();
  }

  return plugin.getSettings();
}

export function updateTrackingSettings(pluginId: string, body: unknown): TrackingSettingsRecord {
  const plugin = requireTrackingPlugin(pluginId);

  if (!plugin.parseSettingsInput || !plugin.updateSettings) {
    throw new TrackingDownloadNotSupportedError();
  }

  const parsedInput = plugin.parseSettingsInput(body);

  if (parsedInput.success === false) {
    throw new InvalidTrackingSubscriptionError(parsedInput.error);
  }

  return plugin.updateSettings(parsedInput.data);
}

export async function createTrackingSubscription(pluginId: string, input: CreateTrackingSubscriptionInput) {
  const plugin = requireTrackingPlugin(pluginId);
  const shelf = requireWebNovelShelf(input.shelfId);
  const source = await plugin.add({shelf, url: input.url});

  const subscription = upsertTrackingSubscription({
    bookId: null,
    enabled: true,
    externalId: source.externalId,
    externalUrl: source.externalUrl,
    pluginId: plugin.id,
    shelfId: shelf.id,
    title: source.title,
  });

  trackingLogger.info(
    {
      externalId: subscription.externalId,
      pluginId: plugin.id,
      shelfId: shelf.id,
      subscriptionId: subscription.id,
    },
    'Created tracking subscription',
  );

  const job = createInitialTrackingDownloadJob(plugin, subscription);
  const updatedSubscription = getTrackingSubscriptionById(plugin.id, subscription.id);

  return updatedSubscription ?? {
    ...subscription,
    lastDownloadJobId: job?.id ?? subscription.lastDownloadJobId,
    lastUpdateStatus: job ? 'download-started' : subscription.lastUpdateStatus,
  };
}

export function updateTrackingSubscription(pluginId: string, subscriptionId: string, input: {enabled: boolean}) {
  const plugin = requireTrackingPlugin(pluginId);
  const subscription = updateTrackingSubscriptionEnabled(plugin.id, subscriptionId, input.enabled);

  trackingLogger.info(
    {
      enabled: input.enabled,
      pluginId: plugin.id,
      subscriptionId: subscription.id,
    },
    'Updated tracking subscription enabled state',
  );

  return plugin.updateEnabled({enabled: input.enabled, subscription});
}

export function deleteTrackingSubscription(pluginId: string, subscriptionId: string) {
  const plugin = requireTrackingPlugin(pluginId);

  deleteTrackingSubscriptionById(plugin.id, subscriptionId);
  trackingLogger.info(
    {
      pluginId: plugin.id,
      subscriptionId,
    },
    'Deleted tracking subscription',
  );
}

export function createTrackingSubscriptionDownloadJob(pluginId: string, subscriptionId: string) {
  const plugin = requireTrackingPlugin(pluginId);

  if (!plugin.download || !plugin.getSettings) {
    throw new TrackingDownloadNotSupportedError();
  }

  const subscription = getTrackingSubscriptionById(plugin.id, subscriptionId);

  if (!subscription) {
    throw new TrackingSubscriptionNotFoundError();
  }

  const job = createInitialTrackingDownloadJob(plugin, subscription);

  if (!job) {
    throw new TrackingDownloadNotSupportedError();
  }

  return {job};
}

export function getTrackingSubscriptionDownloadJob(pluginId: string, jobId: string) {
  const plugin = requireTrackingPlugin(pluginId);
  const job = getTrackingDownloadJob(jobId);

  return job?.pluginId === plugin.id ? job : null;
}

export function registerTrackingSubscriptionsForScannedBook(input: {
  book: BookRecord;
  shelf: ShelfRecord;
}) {
  if (input.shelf.bookType !== 'NovelWeb' || !input.book.serialUrl) {
    return [];
  }

  const settings = getPluginSettings();
  const plugins = listSubscriptionTrackingPlugins(settings);
  const subscriptions: TrackingSubscriptionRecord[] = [];

  for (const plugin of plugins) {
    if (!plugin.subscriptionTracking) {
      continue;
    }

    const source = plugin.subscriptionTracking.resolveTarget({
      book: input.book,
      shelf: input.shelf,
      title: input.book.title,
      url: input.book.serialUrl,
    });

    if (!source) {
      continue;
    }

    subscriptions.push(createScannedSubscription(plugin.subscriptionTracking, input.book, input.shelf, source));
  }

  return subscriptions;
}

function createScannedSubscription(
  plugin: SubscriptionTrackingPlugin,
  book: BookRecord,
  shelf: ShelfRecord,
  source: TrackingSubscriptionSource,
) {
  const subscription = upsertTrackingSubscription({
    bookId: book.id,
    enabled: true,
    externalId: source.externalId,
    externalUrl: source.externalUrl,
    pluginId: plugin.id,
    shelfId: shelf.id,
    title: source.title || book.title,
  });

  if (subscription.createdAt === subscription.updatedAt) {
    trackingLogger.info(
      {
        bookId: book.id,
        externalId: source.externalId,
        pluginId: plugin.id,
        shelfId: shelf.id,
        subscriptionId: subscription.id,
      },
      'Registered scanned tracking subscription',
    );
    notifyTrackingAutoRegistered(plugin, subscription);
  }

  return subscription;
}
