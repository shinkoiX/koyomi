import type {ShelfBookType} from '@/features/library/models/types';

export interface ShelfListItem {
  id: string;
  name: string;
  bookType: ShelfBookType;
  storagePath: string;
  cover: string;
  count: number;
}

export interface CreateShelfFormValues {
  name: string;
  bookType: ShelfBookType;
  storagePath: string;
}

export const defaultCreateShelfFormValues: CreateShelfFormValues = {
  name: '',
  bookType: 'Novel',
  storagePath: '/media/books',
};
