import {constants, promises as fs} from 'node:fs';
import path from 'node:path';

import {companionSizeLimit} from '../../shared/library/companionUpload.js';
import {getReaderZipArchive} from '../archive/readerZipArchiveCache.js';
import {getActiveBookFileByBookId, listBookFilesByShelfId} from '../books/bookFileRepository.js';
import {listBooksByShelfId} from '../books/bookRepository.js';
import type {ParsedChapter} from '../epub/epubReaderTypes.js';
import {readEpubSeries} from '../epub/epubSeries.js';
import {findPackageDocumentPath, getRecord, parseXmlRecord, readZipText} from '../epub/epubXmlUtils.js';
import {getCachedMangaVolumeSource} from '../manga/mangaSourceLoader.js';
import type {BookCompanion, EmbeddedNavigation} from '../metadata/companionTypes.js';
import {readIndex, saveCompanion, saveNavigation} from '../metadata/navigationRepository.js';
import {resolveMangaNavigation, resolveNovelNavigation} from '../metadata/resolveNavigation.js';
import {indexNovelChapters, readNovelStructure} from '../novels/novelChapterIndex.js';
import {hasNovelChapterIndex} from '../novels/novelChapterIndexRepository.js';
import {resolveStoredShelfPath} from '../pathUtils.js';
import {localMetadataReaders} from '../pluginRegistry.js';
import {compareNaturalText} from '../sortUtils.js';
import type {BookFileRecord, ShelfRecord} from '../types.js';
import {inferNovelSeries} from './novelSeries.js';

async function readCompanion(prefix: string, seen: Set<string>): Promise<BookCompanion | undefined> {
  for (const reader of localMetadataReaders) {
    const filePath = prefix + reader.suffix;
    if (!seen.has(filePath)) continue;
    const stat = await fs.lstat(filePath);
    if (!stat.isFile() || stat.size > companionSizeLimit) throw new Error('Invalid companion file.');
    const handle = await fs.open(filePath, constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
      return reader.parse(JSON.parse(await handle.readFile('utf8')));
    } finally {
      await handle.close();
    }
  }
}

// Populate indexes for books scanned before navigation was available.
async function readEmbedded(file: BookFileRecord, manga: boolean): Promise<EmbeddedNavigation> {
  if (!file.fileName.toLowerCase().endsWith('.epub')) return {};
  if (manga) return (await getCachedMangaVolumeSource(file)).metadata?.embedded ?? {};
  const zip = await getReaderZipArchive(file);
  const opf = parseXmlRecord(await readZipText(zip, await findPackageDocumentPath(zip)));
  return {series: readEpubSeries(getRecord(getRecord(opf.package)?.metadata) ?? {})};
}

export async function scanBookCompanions(
  shelf: ShelfRecord,
  scanned: Map<string, EmbeddedNavigation>,
  encountered: Set<string>,
  seen: Set<string>,
  errors: string[],
) {
  const manga = shelf.bookType === 'Manga';
  const groups = new Map<string, BookFileRecord[]>();
  for (const file of listBookFilesByShelfId(shelf.id)) {
    if (file.isMissing || !encountered.has(file.storedPath)) continue;
    const files = groups.get(file.bookId) ?? [];
    files.push(file);
    groups.set(file.bookId, files);
  }
  const activeNovels = new Map<string, BookFileRecord>();
  if (!manga) {
    for (const [bookId, files] of groups) {
      const active = files.length === 1 ? files[0] : getActiveBookFileByBookId(bookId);
      if (active && encountered.has(active.storedPath)) activeNovels.set(bookId, active);
    }
  }
  const inferred = manga ? undefined : inferNovelSeries(shelf, [...activeNovels.values()], listBooksByShelfId(shelf.id));
  for (const [bookId, files] of groups) {
    files.sort((a, b) => compareNaturalText(a.fileName, b.fileName));
    const primary = manga ? files[0] : activeNovels.get(bookId);
    if (!primary) continue;
    // Index the native structure even when a companion is missing or malformed.
    let structure: ParsedChapter[] | undefined;
    if (!manga && !hasNovelChapterIndex(primary)) {
      try {
        structure = (await indexNovelChapters(primary)).structure;
      } catch {
        errors.push('Could not index chapters for ' + primary.fileName + '.');
      }
    }
    const folder = path.dirname(resolveStoredShelfPath(primary.storedPath));
    const root = primary.sourceType === 'watch' ? shelf.watchedPath : shelf.uploadsPath;
    let group: BookCompanion | undefined;
    if (folder !== resolveStoredShelfPath(root)) {
      try {
        group = await readCompanion(folder + path.sep, seen);
        if (group?.chapters || group?.title || (!manga && group?.volumes)) throw new Error('Expected a series companion.');
        const names = new Set(files.map((file) => file.fileName));
        if (group?.volumes?.some((volume) => !names.has(volume.file))) {
          errors.push('Unmatched volume in ' + path.basename(folder) + ' metadata.');
        }
      } catch {
        errors.push('Invalid series metadata for ' + path.basename(folder) + '.');
        continue;
      }
    }
    for (const file of manga ? files : [primary]) {
      const cached = readIndex(file);
      const volume = group?.volumes?.find((item) => item.file === file.fileName);
      let native = scanned.get(file.storedPath) ?? cached?.native;
      try {
        native ??= await readEmbedded(file, manga);
        const local = await readCompanion(resolveStoredShelfPath(file.storedPath) + '.', seen);
        if (local?.volumes) throw new Error('Expected a file companion.');
        const input = local?.chapters ?? volume?.chapters;
        const navigation = manga ? resolveMangaNavigation(file, native, input)
          : input && (cached && JSON.stringify(input) === JSON.stringify(cached.input)
            ? cached.file.navigation
            : await resolveNovelNavigation(file, input, structure ?? await readNovelStructure(file)));
        const title = local?.title ?? volume?.title;
        const position = local?.position ?? volume?.position;
        const metadata = manga && files.length > 1 ? local?.metadata : undefined;
        if (cached || local || navigation || title || position != null || file.fileName.toLowerCase().endsWith('.epub')) {
          saveNavigation(file, {native, input, file: {title, position, navigation, metadata}});
        }
        if (file.id === primary.id) {
          const bookFields = manga && files.length > 1 ? group?.metadata :
            local?.metadata ? {...group?.metadata, ...local.metadata} : group?.metadata;
          const series = local?.series ?? group?.series ?? inferred?.get(bookId) ?? native.series;
          saveCompanion(bookId, bookFields, series);
        }
      } catch {
        errors.push('Invalid metadata or chapter target for ' + file.fileName + '.');
        if (!cached && native) {
          const navigation = manga ? resolveMangaNavigation(file, native) : undefined;
          saveNavigation(file, {native, file: {navigation}});
        }
        if (!cached && file.id === primary.id) saveCompanion(bookId, group?.metadata, group?.series ?? inferred?.get(bookId) ?? native?.series);
      }
    }
  }
}
