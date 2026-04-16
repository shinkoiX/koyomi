import type {ShelfBookType} from '@/features/library/models/types';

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
