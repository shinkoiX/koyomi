import {isShelfFileCompatible, type ShelfCompatibleBookType} from './shelfFileCompatibility.js';

export const companionFileName = 'koyomi.json';
export const companionSuffix = '.' + companionFileName;
export const companionSizeLimit = 1024 * 1024;

export function companionBinding(relativePath: string) {
  if (relativePath.endsWith('/' + companionFileName)) {
    return {folder: true, path: relativePath.slice(0, -companionFileName.length)};
  }
  if (relativePath.endsWith(companionSuffix)) {
    return {folder: false, path: relativePath.slice(0, -companionSuffix.length)};
  }
  return null;
}

export function isShelfUploadCompatible(type: ShelfCompatibleBookType, relativePath: string) {
  const binding = companionBinding(relativePath);
  if (!binding) return isShelfFileCompatible(type, relativePath);
  return binding.folder || isShelfFileCompatible(type, binding.path);
}
