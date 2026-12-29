import {constants, promises as fs} from 'node:fs';
import path from 'node:path';

import {companionSizeLimit} from '../../shared/library/companionUpload.js';
import type {SeriesMembership} from '../../shared/library/bookNavigation.js';
import {getReaderZipArchive} from '../archive/readerZipArchiveCache.js';
import {getActiveBookFileByBookId, listBookFilesByShelfId} from '../books/bookFileRepository.js';
import {listBooksByShelfId} from '../books/bookRepository.js';
import type {ParsedChapter} from '../epub/epubReaderTypes.js';
import {readEpubSeries} from '../epub/epubSeries.js';
import {findPackageDocumentPath, getRecord, parseXmlRecord, readZipText} from '../epub/epubXmlUtils.js';
import {getCachedMangaVolumeSource} from '../manga/mangaSourceLoader.js';
import type {BookCompanion, CompanionFields, EmbeddedNavigation} from '../metadata/companionTypes.js';
import {readIndex, saveCompanion, saveNavigation} from '../metadata/navigationRepository.js';
import {resolveMangaNavigation, resolveNovelNavigation} from '../metadata/resolveNavigation.js';
import {indexNovelChapters, readNovelStructure} from '../novels/novelChapterIndex.js';
import {hasNovelChapterIndex} from '../novels/novelChapterIndexRepository.js';
import {resolveRelativeStoredPath, resolveStoredShelfPath} from '../pathUtils.js';
import {localMetadataReaders} from '../pluginRegistry.js';
import type {BookFileRecord, ShelfRecord} from '../types.js';
import {inferShelfSeries} from './bookSeries.js';

interface FolderCompanionState {
  companion?: BookCompanion;
  failed: boolean;
}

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

  const activeByBookId = new Map<string, BookFileRecord>();
  const fileNamesByFolder = new Map<string, Set<string>>();
  for (const [bookId, files] of groups) {
    const active = files.length === 1 ? files[0] : getActiveBookFileByBookId(bookId);
    if (!active || !encountered.has(active.storedPath)) continue;
    activeByBookId.set(bookId, active);
    const folder = path.dirname(resolveStoredShelfPath(active.storedPath));
    const names = fileNamesByFolder.get(folder) ?? new Set<string>();
    names.add(active.fileName);
    fileNamesByFolder.set(folder, names);
  }

  const inferred = inferShelfSeries(shelf, [...activeByBookId.values()], listBooksByShelfId(shelf.id));
  const folderCompanions = new Map<string, FolderCompanionState>();

  for (const [bookId, primary] of activeByBookId) {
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
    const folderFileNames = fileNamesByFolder.get(folder);
    let folderState = folderCompanions.get(folder);

    if (!folderState) {
      const relativeFilePath = root ? resolveRelativeStoredPath(root, primary.storedPath) : null;
      const isInSubfolder = Boolean(relativeFilePath && path.dirname(relativeFilePath) !== '.');
      if (isInSubfolder) {
        try {
          const parsed = await readCompanion(folder + path.sep, seen);
          if (parsed?.chapters || parsed?.title || (!manga && parsed?.volumes)) {
            throw new Error('Expected a series companion.');
          }
          if (parsed?.volumes?.some((volume) => !folderFileNames?.has(volume.file))) {
            errors.push('Unmatched volume in ' + path.basename(folder) + ' metadata.');
          }
          folderState = {companion: parsed, failed: false};
        } catch {
          errors.push('Invalid series metadata for ' + path.basename(folder) + '.');
          folderState = {failed: true};
        }
      } else {
        folderState = {failed: false};
      }
      folderCompanions.set(folder, folderState);
    }

    if (folderState.failed) continue;

    const group = folderState.companion;
    const isGroupedFolder = (folderFileNames?.size ?? 0) > 1;
    const cached = readIndex(primary);
    const volume = group?.volumes?.find((item) => item.file === primary.fileName);
    let native = scanned.get(primary.storedPath) ?? cached?.native;

    try {
      native ??= await readEmbedded(primary, manga);
      const local = await readCompanion(resolveStoredShelfPath(primary.storedPath) + '.', seen);
      if (local?.volumes) throw new Error('Expected a file companion.');
      const input = local?.chapters ?? volume?.chapters;
      const navigation = manga
        ? resolveMangaNavigation(primary, native, input)
        : input && (cached && JSON.stringify(input) === JSON.stringify(cached.input)
          ? cached.file.navigation
          : await resolveNovelNavigation(primary, input, structure ?? await readNovelStructure(primary)));
      const title = local?.title ?? volume?.title;
      const position = local?.position ?? volume?.position;

      if (cached || local || navigation || title || position != null || primary.fileName.toLowerCase().endsWith('.epub')) {
        saveNavigation(primary, {native, input, file: {title, position, navigation, metadata: local?.metadata}});
      }

      const bookFields = mergeBookCompanionFields({
        groupMetadata: group?.metadata,
        isGroupedFolder,
        localMetadata: local?.metadata,
        volumeTitle: title,
      });
      const series = resolveBookSeriesMembership({
        groupMetadataTitle: isGroupedFolder ? group?.metadata?.title : undefined,
        groupSeries: group?.series,
        inferredSeries: inferred.get(bookId),
        localSeries: local?.series,
        nativeSeries: native.series,
        positionOverride: position,
      });
      saveCompanion(bookId, bookFields, series);
    } catch {
      errors.push('Invalid metadata or chapter target for ' + primary.fileName + '.');
      if (!cached && native) {
        const navigation = manga ? resolveMangaNavigation(primary, native) : undefined;
        saveNavigation(primary, {native, file: {navigation}});
      }
      if (!cached) {
        const fallbackFields = mergeBookCompanionFields({
          groupMetadata: group?.metadata,
          isGroupedFolder,
          volumeTitle: volume?.title,
        });
        const fallbackSeries = resolveBookSeriesMembership({
          groupMetadataTitle: isGroupedFolder ? group?.metadata?.title : undefined,
          groupSeries: group?.series,
          inferredSeries: inferred.get(bookId),
          nativeSeries: native?.series,
          positionOverride: volume?.position,
        });
        saveCompanion(bookId, fallbackFields, fallbackSeries);
      }
    }
  }
}

function mergeBookCompanionFields(input: {
  groupMetadata?: CompanionFields;
  isGroupedFolder: boolean;
  localMetadata?: CompanionFields;
  volumeTitle?: string;
}): CompanionFields | undefined {
  let shared = input.groupMetadata;
  if (shared && input.isGroupedFolder && shared.title !== undefined) {
    const {title: _seriesTitle, ...rest} = shared;
    shared = Object.keys(rest).length > 0 ? rest : undefined;
  }
  const merged: CompanionFields = {
    ...(shared ?? {}),
    ...(input.localMetadata ?? {}),
    ...(input.volumeTitle ? {title: input.volumeTitle} : {}),
  };
  return Object.keys(merged).length > 0 ? merged : undefined;
}

function resolveBookSeriesMembership(input: {
  groupMetadataTitle?: string;
  groupSeries?: SeriesMembership;
  inferredSeries?: SeriesMembership;
  localSeries?: SeriesMembership;
  nativeSeries?: SeriesMembership;
  positionOverride?: number;
}): SeriesMembership | undefined {
  const base = input.localSeries ?? input.groupSeries ?? input.inferredSeries ?? input.nativeSeries;
  if (!base) return undefined;

  const name = input.localSeries?.name
    ?? input.groupSeries?.name
    ?? input.groupMetadataTitle
    ?? base.name;
  const position = input.localSeries?.position
    ?? input.positionOverride
    ?? base.position;

  return {
    key: base.key,
    name,
    ...(position !== undefined ? {position} : {}),
  };
}
