import path from 'node:path';

import type {ShelfBookType} from '../types.js';

const shelfFileExtensionsByBookType = {
  NovelPublished: ['.epub'],
  NovelWeb: ['.epub'],
  Manga: ['.cbz', '.zip'],
} as const satisfies Record<ShelfBookType, readonly string[]>;

export function getAllowedShelfFileExtensions(bookType: ShelfBookType) {
  return shelfFileExtensionsByBookType[bookType];
}

export function isShelfFileCompatible(bookType: ShelfBookType, filePath: string) {
  const extension = path.extname(filePath).toLowerCase();

  return getAllowedShelfFileExtensions(bookType).some((allowedExtension) => allowedExtension === extension);
}

export function getShelfFileCompatibilityError(bookType: ShelfBookType) {
  const formattedExtensions = getAllowedShelfFileExtensions(bookType)
    .map((extension) => extension.toUpperCase())
    .join(', ');

  return `${getShelfBookTypeLabel(bookType)} shelves accept ${formattedExtensions} files only.`;
}

function getShelfBookTypeLabel(bookType: ShelfBookType) {
  if (bookType === 'NovelPublished') {
    return 'Published novel';
  }

  if (bookType === 'NovelWeb') {
    return 'Web novel';
  }

  return 'Manga';
}
