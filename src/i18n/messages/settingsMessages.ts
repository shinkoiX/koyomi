import {settingsGeneralMessages} from './settingsGeneralMessages';
import {
  settingsMetadataMessages,
  settingsNotificationMessages,
} from './settingsMetadataMessages';
import {settingsShelfMessages} from './settingsShelfMessages';
import {settingsTrackingMessages} from './settingsTrackingMessages';

export const settingsMessages = {
  ...settingsGeneralMessages,
  ...settingsShelfMessages,
  metadataForm: settingsMetadataMessages,
  notificationsForm: settingsNotificationMessages,
  trackingForm: settingsTrackingMessages,
} as const;
