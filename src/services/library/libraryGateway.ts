import {
  createBookGateway,
  type BookGateway,
} from './bookGateway';
import {
  createCatalogGateway,
  type CatalogGateway,
} from './catalogGateway';
import {metadataGateway, type MetadataGateway} from './metadataGateway';
import {notificationGateway, type NotificationGateway} from './notificationGateway';
import {readerGateway, type ReaderGateway} from './readerGateway';
import {
  readerTranslationGateway,
  type ReaderTranslationGateway,
} from './readerTranslationGateway';
import {settingsGateway, type SettingsGateway} from './settingsGateway';
import {createShelfGateway, type ShelfGateway} from './shelfGateway';
import {trackingGateway, type TrackingGateway} from './trackingGateway';

export type LibraryGateway =
  & BookGateway
  & CatalogGateway
  & MetadataGateway
  & NotificationGateway
  & ReaderGateway
  & ReaderTranslationGateway
  & ShelfGateway
  & SettingsGateway
  & TrackingGateway;

export const libraryGateway: LibraryGateway = {
  ...createBookGateway(),
  ...createCatalogGateway(),
  ...metadataGateway,
  ...notificationGateway,
  ...readerGateway,
  ...readerTranslationGateway,
  ...createShelfGateway(),
  ...settingsGateway,
  ...trackingGateway,
};
