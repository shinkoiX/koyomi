import {useMemo} from 'react';

import type {MetadataBookItem, MetadataBooksPayload} from '@/features/library/models/types';
import {messages} from '@/i18n';

const standaloneSeriesFilterValue = '__standalone__';

export function useMetadataBookFilters(input: {
  payload: MetadataBooksPayload;
  query: string;
  selectedSeriesName: string;
  selectedShelfId: string;
}) {
  const filteredBooks = useMemo(() => {
    const normalizedQuery = input.query.trim().toLowerCase();

    return input.payload.books.filter((book) => {
      if (input.selectedShelfId && book.shelfId !== input.selectedShelfId) {
        return false;
      }

      if (input.selectedSeriesName && getSeriesFilterValue(book.seriesName) !== input.selectedSeriesName) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const haystack = [
        book.fileName,
        book.storedPath,
        book.shelfName,
        book.seriesName,
        book.currentMetadata.title,
        book.currentMetadata.author,
        book.currentMetadata.isbn,
      ].join(' ').toLowerCase();

      return haystack.includes(normalizedQuery);
    });
  }, [input.payload.books, input.query, input.selectedSeriesName, input.selectedShelfId]);

  const shelfOptions = useMemo(() => {
    const shelvesById = new Map<string, string>();

    for (const book of input.payload.books) {
      shelvesById.set(book.shelfId, book.shelfName);
    }

    return [...shelvesById.entries()]
      .map(([id, name]) => ({id, name}))
      .sort((left, right) => left.name.localeCompare(right.name));
  }, [input.payload.books]);

  const seriesOptions = useMemo(() => {
    const seriesNames = new Set<string>();

    for (const book of input.payload.books) {
      if (input.selectedShelfId && book.shelfId !== input.selectedShelfId) {
        continue;
      }

      seriesNames.add(getSeriesFilterValue(book.seriesName));
    }

    return [...seriesNames]
      .map((value) => ({
        label: value === standaloneSeriesFilterValue ? messages.settings.metadataForm.standaloneSeries : value,
        value,
      }))
      .sort((left, right) => left.label.localeCompare(right.label));
  }, [input.payload.books, input.selectedShelfId]);

  return {
    filteredBooks,
    seriesOptions,
    shelfOptions,
  };
}

export function formatMetadataTitle(book: MetadataBookItem) {
  return book.currentMetadata.title || messages.settings.metadataForm.emptyValue;
}

export function formatMetadataSeriesName(book: MetadataBookItem) {
  return book.seriesName || messages.settings.metadataForm.standaloneSeries;
}

function getSeriesFilterValue(seriesName: string) {
  return seriesName || standaloneSeriesFilterValue;
}
