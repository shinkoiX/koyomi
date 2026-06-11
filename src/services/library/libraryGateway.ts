import {
  createLibraryContentGateway,
  type LibraryContentGateway,
} from './libraryContentGateway';
import {metadataGateway, type MetadataGateway} from './metadataGateway';
import {notificationGateway, type NotificationGateway} from './notificationGateway';
import {readerGateway, type ReaderGateway} from './readerGateway';
import {
  readerTranslationGateway,
  type ReaderTranslationGateway,
} from './readerTranslationGateway';
import {settingsGateway, type SettingsGateway} from './settingsGateway';
import {trackingGateway, type TrackingGateway} from './trackingGateway';

export type LibraryGateway =
  & LibraryContentGateway
  & MetadataGateway
  & NotificationGateway
  & ReaderGateway
  & ReaderTranslationGateway
  & SettingsGateway
  & TrackingGateway;

export const libraryGateway: LibraryGateway = {
  ...createLibraryContentGateway(),
  ...metadataGateway,
  ...notificationGateway,
  ...readerGateway,
  ...readerTranslationGateway,
  ...settingsGateway,
  ...trackingGateway,
};
