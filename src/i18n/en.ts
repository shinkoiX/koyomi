import {authMessages, commonMessages, headerMessages} from './messages/coreMessages';
import {
  bookMessages,
  favoriteMessages,
  homeMessages,
  libraryMessages,
  shelfMessages,
} from './messages/libraryMessages';
import {readerMessages} from './messages/readerMessages';
import {settingsMessages} from './messages/settingsMessages';

export const en = {
  auth: authMessages,
  book: bookMessages,
  common: commonMessages,
  favorite: favoriteMessages,
  header: headerMessages,
  home: homeMessages,
  library: libraryMessages,
  reader: readerMessages,
  settings: settingsMessages,
  shelf: shelfMessages,
} as const;
