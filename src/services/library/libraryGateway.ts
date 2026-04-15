import type {LibraryCatalog} from '@/features/library/models/types';

import {
  bookVolumes,
  currentlyReading,
  mockChapter,
  mockToc,
  recentlyAdded,
  shelfBooks,
  shelves,
} from '@/features/library/mocks/libraryData';

export interface LibraryGateway {
  getCatalog(): Promise<LibraryCatalog>;
}

class MockLibraryGateway implements LibraryGateway {
  async getCatalog(): Promise<LibraryCatalog> {
    return {
      bookVolumes,
      currentlyReading,
      mockChapter,
      mockToc,
      recentlyAdded,
      shelfBooks,
      shelves,
    };
  }
}

export const libraryGateway: LibraryGateway = new MockLibraryGateway();
