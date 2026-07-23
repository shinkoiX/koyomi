import {database} from '../database.js';
import {clearBookCompleted, markBookCompleted} from '../library/completedBookRepository.js';
import {
  clearMangaVolumeCompleted,
  listCompletedMangaVolumeIds,
  markMangaVolumeCompleted,
} from './mangaVolumeCompletionRepository.js';
import {getMangaBookVolumeFileRecords} from './mangaVolumeService.js';

export type MangaVolumeCompletionScope = 'through' | 'volume';

export interface MangaVolumeCompletionChange {
  bookCompletionChanged: boolean;
  completedVolumeIds: string[];
  volumeCompletionChanged: boolean;
}

const markMangaVolumesCompletedTransaction = database.transaction((
  bookId: string,
  volumeId: string,
  scope: MangaVolumeCompletionScope,
) => markMangaVolumesCompletedInTransaction(bookId, volumeId, scope));

const clearMangaVolumesCompletedTransaction = database.transaction((
  bookId: string,
  volumeId: string,
  scope: MangaVolumeCompletionScope,
) => {
  const targetVolumes = getTargetVolumes(bookId, volumeId, scope);

  if (!targetVolumes) {
    return null;
  }

  let volumeCompletionChanged = false;

  for (const volume of targetVolumes) {
    volumeCompletionChanged = clearMangaVolumeCompleted(volume.id) || volumeCompletionChanged;
  }

  const bookCompletionChanged = synchronizeMangaBookCompletion(bookId);

  return createCompletionChange(bookId, bookCompletionChanged, volumeCompletionChanged);
});

const markAllMangaVolumesCompletedTransaction = database.transaction((bookId: string) => {
  const volumes = getMangaBookVolumeFileRecords(bookId);

  if (volumes.length === 0) {
    return null;
  }

  let volumeCompletionChanged = false;

  for (const volume of volumes) {
    volumeCompletionChanged = markMangaVolumeCompleted(volume.id) || volumeCompletionChanged;
  }

  const bookCompletionChanged = synchronizeMangaBookCompletion(bookId);

  return createCompletionChange(bookId, bookCompletionChanged, volumeCompletionChanged);
});

const clearAllMangaVolumesCompletedTransaction = database.transaction((bookId: string) => {
  const volumes = getMangaBookVolumeFileRecords(bookId);

  if (volumes.length === 0) {
    return null;
  }

  let volumeCompletionChanged = false;

  for (const volume of volumes) {
    volumeCompletionChanged = clearMangaVolumeCompleted(volume.id) || volumeCompletionChanged;
  }

  const bookCompletionChanged = synchronizeMangaBookCompletion(bookId);

  return createCompletionChange(bookId, bookCompletionChanged, volumeCompletionChanged);
});

export function markMangaVolumesCompleted(
  bookId: string,
  volumeId: string,
  scope: MangaVolumeCompletionScope,
) {
  return markMangaVolumesCompletedTransaction(bookId, volumeId, scope);
}

export function clearMangaVolumesCompleted(
  bookId: string,
  volumeId: string,
  scope: MangaVolumeCompletionScope,
) {
  return clearMangaVolumesCompletedTransaction(bookId, volumeId, scope);
}

export function markAllMangaVolumesCompleted(bookId: string) {
  return markAllMangaVolumesCompletedTransaction(bookId);
}

export function clearAllMangaVolumesCompleted(bookId: string) {
  return clearAllMangaVolumesCompletedTransaction(bookId);
}

export function markMangaVolumeCompletedFromProgress(bookId: string, volumeId: string) {
  return markMangaVolumesCompletedInTransaction(bookId, volumeId, 'volume');
}

export function resetMangaVolumeCompletion(bookId: string, volumeId: string) {
  const volumeCompletionChanged = clearMangaVolumeCompleted(volumeId);
  const bookCompletionChanged = synchronizeMangaBookCompletion(bookId);

  return {bookCompletionChanged, volumeCompletionChanged};
}

export function synchronizeMangaBookCompletion(bookId: string) {
  const volumes = getMangaBookVolumeFileRecords(bookId);
  const completedVolumeIds = new Set(listCompletedMangaVolumeIds(bookId));
  const isCompleted = volumes.length > 0 && volumes.every((volume) => completedVolumeIds.has(volume.id));

  return isCompleted ? markBookCompleted(bookId) : clearBookCompleted(bookId);
}

function markMangaVolumesCompletedInTransaction(
  bookId: string,
  volumeId: string,
  scope: MangaVolumeCompletionScope,
) {
  const targetVolumes = getTargetVolumes(bookId, volumeId, scope);

  if (!targetVolumes) {
    return null;
  }

  let volumeCompletionChanged = false;

  for (const volume of targetVolumes) {
    volumeCompletionChanged = markMangaVolumeCompleted(volume.id) || volumeCompletionChanged;
  }

  const bookCompletionChanged = synchronizeMangaBookCompletion(bookId);

  return createCompletionChange(bookId, bookCompletionChanged, volumeCompletionChanged);
}

function getTargetVolumes(
  bookId: string,
  volumeId: string,
  scope: MangaVolumeCompletionScope,
) {
  const volumes = getMangaBookVolumeFileRecords(bookId);
  const selectedVolumeIndex = volumes.findIndex((volume) => volume.id === volumeId);

  if (selectedVolumeIndex < 0) {
    return null;
  }

  return scope === 'through'
    ? volumes.slice(0, selectedVolumeIndex + 1)
    : [volumes[selectedVolumeIndex]];
}

function createCompletionChange(
  bookId: string,
  bookCompletionChanged: boolean,
  volumeCompletionChanged: boolean,
): MangaVolumeCompletionChange {
  return {
    bookCompletionChanged,
    completedVolumeIds: listCompletedMangaVolumeIds(bookId),
    volumeCompletionChanged,
  };
}
