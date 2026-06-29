import type {ShelfBookType} from './shelfTypes';

const shelfFileExtensionsByBookType = {
  NovelPublished: ['.epub'],
  NovelWeb: ['.epub'],
  Manga: ['.cbz', '.zip'],
} as const satisfies Record<ShelfBookType, readonly string[]>;

export function getAllowedShelfFileExtensions(bookType: ShelfBookType) {
  return shelfFileExtensionsByBookType[bookType];
}

export function getShelfUploadAccept(bookType: ShelfBookType) {
  return getAllowedShelfFileExtensions(bookType).join(',');
}

export function isShelfFileCompatible(bookType: ShelfBookType, filePath: string) {
  const normalizedPath = filePath.trim().toLowerCase();

  return getAllowedShelfFileExtensions(bookType).some((extension) => normalizedPath.endsWith(extension));
}
