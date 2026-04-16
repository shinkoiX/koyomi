export const shelfBookTypes = ['Novel', 'Manga', 'Comic'] as const;

export type ShelfBookType = (typeof shelfBookTypes)[number];

export interface CreateShelfInput {
  name: string;
  bookType: ShelfBookType;
  storagePath: string;
}

export interface ShelfRecord {
  id: string;
  name: string;
  bookType: ShelfBookType;
  storagePath: string;
  createdAt: string;
  updatedAt: string;
}
