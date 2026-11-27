import type {BookMetadataSnapshot} from '@/features/library/models/types';
import {messages} from '@/i18n';

const metadataColumnStorageKey = 'koyomi.metadataManager.selectedColumns';
const metadataColumnWidthStorageKey = 'koyomi.metadataManager.columnWidths';
const metadataFileColumnId = 'file';
const defaultMetadataColumnIds: MetadataColumnId[] = ['title', 'author', 'publisher', 'publishedAt', 'isbn'];
const defaultMetadataColumnWidths: Record<string, number> = {
  [metadataFileColumnId]: 240,
  title: 220,
  author: 180,
  publisher: 176,
  publishedAt: 132,
  isbn: 164,
  serialUrl: 260,
  serialStartedAt: 148,
  serialUpdatedAt: 148,
  language: 108,
  description: 300,
};

export type MetadataColumnId =
  | 'title'
  | 'author'
  | 'publisher'
  | 'publishedAt'
  | 'isbn'
  | 'serialUrl'
  | 'serialStartedAt'
  | 'serialUpdatedAt'
  | 'language'
  | 'description';

export const metadataColumnDefinitions: Array<{id: MetadataColumnId; label: string}> = [
  {id: 'title', label: messages.settings.metadataForm.columnTitle},
  {id: 'author', label: messages.settings.metadataForm.columnAuthor},
  {id: 'publisher', label: messages.settings.metadataForm.columnPublisher},
  {id: 'publishedAt', label: messages.settings.metadataForm.columnPublishedAt},
  {id: 'isbn', label: messages.settings.metadataForm.columnIsbn},
  {id: 'serialUrl', label: messages.settings.metadataForm.columnSerialUrl},
  {id: 'serialStartedAt', label: messages.settings.metadataForm.columnSerialStartedAt},
  {id: 'serialUpdatedAt', label: messages.settings.metadataForm.columnSerialUpdatedAt},
  {id: 'language', label: messages.settings.metadataForm.columnLanguage},
  {id: 'description', label: messages.settings.metadataForm.columnDescription},
];

export function getMetadataColumnValue(metadata: BookMetadataSnapshot, columnId: MetadataColumnId) {
  return metadata[columnId] || '';
}

export function getDefaultMetadataColumnWidth(columnId: string) {
  return defaultMetadataColumnWidths[columnId] ?? 224;
}

export function getMetadataFileColumnId() {
  return metadataFileColumnId;
}

export function loadSelectedMetadataColumnIds() {
  if (typeof window === 'undefined') {
    return defaultMetadataColumnIds;
  }

  try {
    const storedValue = window.localStorage.getItem(metadataColumnStorageKey);

    if (!storedValue) {
      return defaultMetadataColumnIds;
    }

    return normalizeMetadataColumnIds(JSON.parse(storedValue));
  } catch {
    return defaultMetadataColumnIds;
  }
}

export function saveSelectedMetadataColumnIds(columnIds: MetadataColumnId[]) {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(metadataColumnStorageKey, JSON.stringify(columnIds));
}

export function loadMetadataColumnWidths() {
  if (typeof window === 'undefined') {
    return defaultMetadataColumnWidths;
  }

  try {
    const storedValue = window.localStorage.getItem(metadataColumnWidthStorageKey);

    if (!storedValue) {
      return defaultMetadataColumnWidths;
    }

    return normalizeMetadataColumnWidths(JSON.parse(storedValue));
  } catch {
    return defaultMetadataColumnWidths;
  }
}

export function saveMetadataColumnWidths(widths: Record<string, number>) {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(metadataColumnWidthStorageKey, JSON.stringify(widths));
}

export function normalizeMetadataColumnIds(value: unknown) {
  const knownColumnIds = new Set(metadataColumnDefinitions.map((definition) => definition.id));
  const selectedColumnIds = Array.isArray(value)
    ? value.filter((columnId): columnId is MetadataColumnId => (
      typeof columnId === 'string' && knownColumnIds.has(columnId as MetadataColumnId)
    ))
    : defaultMetadataColumnIds;
  const uniqueColumnIds = [...new Set(selectedColumnIds)];
  const orderedColumnIds = metadataColumnDefinitions
    .map((definition) => definition.id)
    .filter((columnId) => uniqueColumnIds.includes(columnId));

  return orderedColumnIds.length > 0 ? orderedColumnIds : defaultMetadataColumnIds;
}

export function normalizeMetadataColumnWidths(value: unknown) {
  const widths: Record<string, number> = {...defaultMetadataColumnWidths};

  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return widths;
  }

  for (const [columnId, width] of Object.entries(value)) {
    if (columnId in defaultMetadataColumnWidths && typeof width === 'number') {
      widths[columnId] = normalizeMetadataColumnWidth(width);
    }
  }

  return widths;
}

export function normalizeMetadataColumnWidth(width: number) {
  return Math.min(Math.max(Math.round(width), 100), 520);
}

export function buildEmptyMetadataDraft(): BookMetadataSnapshot {
  return {
    author: '',
    cover: '',
    coverThumbnail: '',
    description: '',
    isbn: '',
    serialUrl: '',
    serialStartedAt: '',
    serialUpdatedAt: '',
    language: '',
    publishedAt: '',
    publisher: '',
    title: '',
  };
}

export function getDefaultMetadataColumnIds() {
  return defaultMetadataColumnIds;
}
