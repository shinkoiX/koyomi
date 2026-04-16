import type {ShelfBookType} from '@/features/library/models/types';

export const shelfBookTypeOptions: ShelfBookType[] = ['Novel', 'Manga', 'Comic'];

export interface ShelfListItem {
  id: string;
  name: string;
  bookType: ShelfBookType;
  watchedPath: string;
  uploadsPath: string;
  cover: string;
  count: number;
}

export interface CreateShelfFormValues {
  name: string;
  bookType: ShelfBookType;
  watchedPath: string;
  uploadsPath: string;
}

export const defaultCreateShelfFormValues: CreateShelfFormValues = {
  name: '',
  bookType: 'Novel',
  watchedPath: '',
  uploadsPath: './library/uploads',
};

export function buildShelfUploadsPath(name: string) {
  const trimmedName = name.trim();

  if (!trimmedName) {
    return './library/uploads';
  }

  const pathSegment = trimmedName
    .normalize('NFKC')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (!pathSegment) {
    return './library/uploads';
  }

  return `./library/uploads/${pathSegment}`;
}
