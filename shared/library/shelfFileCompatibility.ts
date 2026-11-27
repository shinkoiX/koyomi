export type ShelfCompatibleBookType = 'NovelPublished' | 'NovelWeb' | 'Manga';

export const shelfFileExtensionsByBookType = {
  NovelPublished: ['.epub', '.txt', '.azw3', '.mobi'],
  NovelWeb: ['.epub', '.txt', '.azw3', '.mobi'],
  Manga: ['.cbz', '.zip', '.cbr', '.rar', '.cb7', '.7z', '.epub', '.pdf'],
} as const satisfies Record<ShelfCompatibleBookType, readonly string[]>;

export function getAllowedShelfFileExtensions(bookType: ShelfCompatibleBookType): readonly string[] {
  return shelfFileExtensionsByBookType[bookType];
}

export function getShelfUploadAccept(bookType: ShelfCompatibleBookType): string {
  return getAllowedShelfFileExtensions(bookType).join(',');
}

export function getFileExtension(filePath: string): string {
  const trimmedPath = filePath.trim();
  const lastSlashIndex = Math.max(trimmedPath.lastIndexOf('/'), trimmedPath.lastIndexOf('\\'));
  const fileName = lastSlashIndex >= 0 ? trimmedPath.slice(lastSlashIndex + 1) : trimmedPath;
  const lastDotIndex = fileName.lastIndexOf('.');

  if (lastDotIndex <= 0) {
    return '';
  }

  return fileName.slice(lastDotIndex).toLowerCase();
}

export function isShelfFileCompatible(bookType: ShelfCompatibleBookType, filePath: string): boolean {
  const extension = getFileExtension(filePath);

  return getAllowedShelfFileExtensions(bookType).includes(extension);
}

export function getShelfFileCompatibilityError(bookType: ShelfCompatibleBookType): string {
  const formattedExtensions = getAllowedShelfFileExtensions(bookType)
    .map((extension) => extension.toUpperCase())
    .join(', ');

  return `${getShelfBookTypeLabel(bookType)} shelves accept ${formattedExtensions} files only.`;
}

function getShelfBookTypeLabel(bookType: ShelfCompatibleBookType): string {
  if (bookType === 'NovelPublished') {
    return 'Published novel';
  }

  if (bookType === 'NovelWeb') {
    return 'Web novel';
  }

  return 'Manga';
}
