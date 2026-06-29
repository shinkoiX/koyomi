import {messages} from '@/i18n';

import type {ShelfBookType} from './shelfTypes';

export interface BookContentLabels {
  allItems: string;
  itemPlural: string;
  loadFailed: string;
  loading: string;
  unavailable: string;
}

export function getBookContentLabels(bookType: ShelfBookType): BookContentLabels {
  if (bookType === 'Manga') {
    return {
      allItems: messages.book.allVolumes,
      itemPlural: messages.book.volumes,
      loadFailed: messages.book.volumesLoadFailed,
      loading: messages.book.volumesLoading,
      unavailable: messages.book.volumesUnavailable,
    };
  }

  return {
    allItems: messages.book.allChapters,
    itemPlural: messages.book.chapters,
    loadFailed: messages.book.chaptersLoadFailed,
    loading: messages.book.chaptersLoading,
    unavailable: messages.book.chaptersUnavailable,
  };
}
