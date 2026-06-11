import {useState} from 'react';

import {
  getDefaultMetadataColumnIds,
  loadMetadataColumnWidths,
  loadSelectedMetadataColumnIds,
  normalizeMetadataColumnIds,
  normalizeMetadataColumnWidth,
  saveMetadataColumnWidths,
  saveSelectedMetadataColumnIds,
  type MetadataColumnId,
} from '@/features/settings/models/metadataColumns';

export function useMetadataColumnSettings() {
  const [selectedMetadataColumnIds, setSelectedMetadataColumnIds] = useState<MetadataColumnId[]>(loadSelectedMetadataColumnIds);
  const [metadataColumnWidths, setMetadataColumnWidths] = useState<Record<string, number>>(loadMetadataColumnWidths);

  function toggleMetadataColumn(columnId: MetadataColumnId, selected: boolean) {
    setSelectedMetadataColumnIds((current) => {
      const next = selected
        ? [...current, columnId]
        : current.filter((currentColumnId) => currentColumnId !== columnId);
      const normalizedNext = normalizeMetadataColumnIds(next);

      if (normalizedNext.length === 0) {
        return current;
      }

      saveSelectedMetadataColumnIds(normalizedNext);
      return normalizedNext;
    });
  }

  function resetMetadataColumns() {
    const defaultColumnIds = getDefaultMetadataColumnIds();

    saveSelectedMetadataColumnIds(defaultColumnIds);
    setSelectedMetadataColumnIds(defaultColumnIds);
  }

  function resizeMetadataColumn(columnId: string, width: number) {
    setMetadataColumnWidths((current) => {
      const next = {
        ...current,
        [columnId]: normalizeMetadataColumnWidth(width),
      };

      saveMetadataColumnWidths(next);
      return next;
    });
  }

  return {
    metadataColumnWidths,
    resetMetadataColumns,
    resizeMetadataColumn,
    selectedMetadataColumnIds,
    toggleMetadataColumn,
  };
}
