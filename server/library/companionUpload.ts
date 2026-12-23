import fs from 'node:fs';
import path from 'node:path';
import {companionBinding, companionSizeLimit, isShelfUploadCompatible} from '../../shared/library/companionUpload.js';
import {isPathWithinDirectory} from '../pathUtils.js';
import type {ShelfRecord} from '../types.js';
import {resolveAllowedStoredLibraryPath} from './libraryPathPolicy.js';
import {isShelfFileCompatible} from './shelfFileCompatibility.js';

export function acceptsShelfUpload(shelf: ShelfRecord, relativePath: string, size?: number) {
  if (!isShelfUploadCompatible(shelf.bookType, relativePath)) return false;
  const binding = companionBinding(relativePath);
  if (!binding) return true;
  if (size !== undefined && size > companionSizeLimit) return false;
  const root = resolveAllowedStoredLibraryPath(shelf.uploadsPath);
  const target = path.resolve(root, binding.path);
  if (!isPathWithinDirectory(root, target) || !fs.existsSync(target)) return false;
  const stat = fs.lstatSync(target);
  if (!binding.folder) return stat.isFile();
  return stat.isDirectory() && fs.readdirSync(target, {withFileTypes: true})
    .some((entry) => entry.isFile() && isShelfFileCompatible(shelf.bookType, entry.name));
}
