import {getShelfById} from '../library/shelfRepository.js';
import {getEnabledSubscriptionTrackingPlugin} from '../pluginRegistry.js';
import {getPluginSettings} from '../settings/pluginSettingsRepository.js';
import {
  TrackingPluginNotFoundError,
  UnsupportedTrackingShelfError,
} from './trackingErrors.js';

export function requireTrackingPlugin(pluginId: string) {
  const plugin = getEnabledSubscriptionTrackingPlugin(pluginId, getPluginSettings());

  if (!plugin) {
    throw new TrackingPluginNotFoundError();
  }

  return plugin;
}

export function requireWebNovelShelf(shelfId: string) {
  const shelf = getShelfById(shelfId);

  if (!shelf) {
    throw new UnsupportedTrackingShelfError();
  }

  if (shelf.bookType !== 'NovelWeb') {
    throw new UnsupportedTrackingShelfError();
  }

  return shelf;
}
