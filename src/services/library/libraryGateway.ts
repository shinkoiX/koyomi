import type {
  CreateShelfRequest,
  LibraryCatalog,
  Shelf,
  ShelfDto,
} from '@/features/library/models/types';

import {
  bookVolumes,
  currentlyReading,
  mockChapter,
  mockToc,
  recentlyAdded,
} from '@/features/library/mocks/libraryData';
import {apiRequest} from '@/services/http/apiClient';

export interface LibraryGateway {
  getCatalog(): Promise<LibraryCatalog>;
  createShelf(input: CreateShelfRequest): Promise<Shelf>;
}

class ApiLibraryGateway implements LibraryGateway {
  async getCatalog(): Promise<LibraryCatalog> {
    const shelves = await apiRequest<ShelfDto[]>('/api/shelves');

    return {
      bookVolumes,
      currentlyReading,
      mockChapter,
      mockToc,
      recentlyAdded,
      shelfBooksByShelfId: Object.fromEntries(shelves.map((shelf) => [shelf.id, []])),
      shelves: shelves.map(mapShelfDto),
    };
  }

  async createShelf(input: CreateShelfRequest): Promise<Shelf> {
    const shelf = await apiRequest<ShelfDto>('/api/shelves', {
      body: JSON.stringify(input),
      method: 'POST',
    });

    return mapShelfDto(shelf);
  }
}

export const libraryGateway: LibraryGateway = new ApiLibraryGateway();

function mapShelfDto(shelf: ShelfDto): Shelf {
  return shelf;
}
