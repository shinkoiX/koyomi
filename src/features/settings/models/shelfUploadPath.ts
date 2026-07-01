import type {DirectoryEntry, ShelfCollectionSummary} from '@/features/library/models/types';

export interface ShelfUploadPathOption {
  bookCount: number | null;
  id: string;
  name: string;
}

export function buildShelfUploadPathOptions(
  collections: ShelfCollectionSummary[],
  directories: DirectoryEntry[],
): ShelfUploadPathOption[] {
  const optionsByName = new Map<string, ShelfUploadPathOption>();

  for (const collection of collections) {
    optionsByName.set(collection.name, {
      bookCount: collection.bookCount,
      id: `collection:${collection.id}`,
      name: collection.name,
    });
  }

  for (const directory of directories) {
    if (optionsByName.has(directory.name)) {
      continue;
    }

    optionsByName.set(directory.name, {
      bookCount: null,
      id: `directory:${directory.relativePath}`,
      name: directory.name,
    });
  }

  return [...optionsByName.values()].sort((left, right) =>
    left.name.localeCompare(right.name, undefined, {numeric: true, sensitivity: 'base'}),
  );
}

export function joinUploadTargetPath(targetPath: string, sourcePath: string) {
  const normalizedTargetPath = normalizeUploadPath(targetPath);
  const normalizedSourcePath = normalizeUploadPath(sourcePath);

  return normalizedTargetPath ? `${normalizedTargetPath}/${normalizedSourcePath}` : normalizedSourcePath;
}

export function normalizeNewUploadCollectionName(value: string):
  | {success: true; collectionName: string}
  | {success: false} {
  const collectionName = value.trim();

  if (
    !collectionName ||
    collectionName.includes('\0') ||
    collectionName.includes('/') ||
    collectionName.includes('\\') ||
    collectionName === '.' ||
    collectionName === '..'
  ) {
    return {success: false};
  }

  return {success: true, collectionName};
}

function normalizeUploadPath(value: string) {
  return value.trim().replace(/\\/g, '/').replace(/\/+/g, '/').replace(/^\/|\/$/g, '');
}
