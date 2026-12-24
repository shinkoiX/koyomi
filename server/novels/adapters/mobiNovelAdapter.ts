import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {getReaderZipArchiveVersion} from '../../archive/readerZipArchiveCache.js';
import {
  coverAssetsDirectoryPath,
  coverAssetsPublicPath,
  novelResourceAssetsDirectoryPath,
} from '../../dataPaths.js';
import {writeCoverAssets} from '../../epub/coverAssetProcessor.js';
import {isPathWithinDirectory, resolveStoredShelfPath} from '../../pathUtils.js';
import {ReaderResourceUnavailableError} from '../../readerErrors.js';
import type {ScannedBookMetadata} from '../../scanning/scannedBookMetadata.js';
import {openMobiOrKf8File, readMobiHeaderExtras} from '../mobi/mobiDocumentLoader.js';
import {buildMobiReaderDocument, readMobiChapterStructure} from '../mobi/mobiHtmlNormalizer.js';
import {guessNovelResourceContentType, type NovelFormatAdapter} from '../novelFormatTypes.js';

export const mobiNovelAdapter: NovelFormatAdapter = {
  extensions: ['.azw3', '.mobi'],

  async scanMetadata(input): Promise<ScannedBookMetadata> {
    const tempResourceDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-mobi-scan-'));

    try {
      const loaded = await openMobiOrKf8File(input.filePath, tempResourceDir);
      const metadata = loaded.parser.getMetadata();
      const extras = await readMobiHeaderExtras(input.filePath);
      const coverAssets = await extractMobiCoverAssets({
        contentFingerprint: input.contentFingerprint,
        coverDirectoryPath: input.coverDirectoryPath ?? coverAssetsDirectoryPath,
        coverPublicBasePath: input.coverPublicBasePath ?? coverAssetsPublicPath,
        coverFilePath: safeGetCoverImagePath(loaded.parser),
        fallbackCoverBuffer: extras.coverBuffer,
      });

      return {
        author: metadata.author.map((value) => value.trim()).filter(Boolean).join(', '),
        cover: coverAssets.cover,
        coverThumbnail: coverAssets.coverThumbnail,
        description: normalizeMetadataString(metadata.description),
        isbn: extractIsbn(extras.isbn) || extractIsbn(metadata.identifier),
        language: normalizeLanguage(metadata.language),
        publishedAt: normalizeMetadataString(metadata.published),
        publisher: normalizeMetadataString(metadata.publisher),
        serialStartedAt: '',
        serialUpdatedAt: '',
        serialUrl: '',
        subjects: metadata.subject.map((value) => value.trim()).filter(Boolean),
        title: normalizeMetadataString(metadata.title) || input.fallbackTitle,
      };
    } finally {
      await fs.promises.rm(tempResourceDir, {force: true, recursive: true});
    }
  },

  async readChapterStructure(input) {
    const resourceDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-mobi-index-'));
    try {
      const loaded = await openMobiOrKf8File(resolveStoredShelfPath(input.bookFile.storedPath), resourceDirectoryPath);
      return await readMobiChapterStructure({...input, loaded, resourceDirectoryPath});
    } finally {
      await fs.promises.rm(resourceDirectoryPath, {force: true, recursive: true});
    }
  },

  async readDocument(input) {
    const filePath = resolveStoredShelfPath(input.bookFile.storedPath);
    const resourceDirectoryPath = getMobiResourceDirectoryPath(input.bookFile.contentFingerprint);
    const loaded = await openMobiOrKf8File(filePath, resourceDirectoryPath);

    return buildMobiReaderDocument({
      bookId: input.bookId,
      fallbackTitle: input.fallbackTitle,
      loaded,
      resourceDirectoryPath,
      resourceVersion: input.resourceVersion,
    });
  },

  async readResource(bookFile, resourcePath) {
    const normalizedResourcePath = normalizeRequestedResourcePath(resourcePath);

    if (!normalizedResourcePath) {
      throw new ReaderResourceUnavailableError(`Book resource not found: ${resourcePath}`);
    }

    const resourceDirectoryPath = getMobiResourceDirectoryPath(bookFile.contentFingerprint);
    const targetFilePath = path.resolve(resourceDirectoryPath, normalizedResourcePath);

    if (!isPathWithinDirectory(resourceDirectoryPath, targetFilePath)) {
      throw new ReaderResourceUnavailableError(`Book resource not found: ${resourcePath}`);
    }

    if (!fs.existsSync(targetFilePath)) {
      await ensureMobiResourcesExtracted(bookFile, resourceDirectoryPath);
    }

    if (!fs.existsSync(targetFilePath)) {
      throw new ReaderResourceUnavailableError(`Book resource not found: ${normalizedResourcePath}`);
    }

    return {
      buffer: await fs.promises.readFile(targetFilePath),
      contentType: guessNovelResourceContentType(normalizedResourcePath),
      contentVersion: getReaderZipArchiveVersion(bookFile),
      path: normalizedResourcePath,
    };
  },
};

function getMobiResourceDirectoryPath(contentFingerprint: string) {
  return path.join(novelResourceAssetsDirectoryPath, contentFingerprint);
}

async function ensureMobiResourcesExtracted(
  bookFile: {storedPath: string},
  resourceDirectoryPath: string,
) {
  const filePath = resolveStoredShelfPath(bookFile.storedPath);
  const loaded = await openMobiOrKf8File(filePath, resourceDirectoryPath);

  for (const chapter of loaded.parser.getSpine()) {
    try {
      loaded.parser.loadChapter(chapter.id);
    } catch {
      // Skip malformed chapters during resource warm-up.
    }
  }
}

async function extractMobiCoverAssets(input: {
  contentFingerprint: string;
  coverDirectoryPath: string;
  coverFilePath: string;
  coverPublicBasePath: string;
  fallbackCoverBuffer: Buffer | null;
}) {
  try {
    const buffer = input.coverFilePath && fs.existsSync(input.coverFilePath)
      ? await fs.promises.readFile(input.coverFilePath)
      : input.fallbackCoverBuffer;

    if (!buffer || buffer.length === 0) {
      return {cover: '', coverThumbnail: ''};
    }

    const extension = (input.coverFilePath ? path.extname(input.coverFilePath) : '') || detectImageExtension(buffer);

    return await writeCoverAssets({
      buffer,
      contentFingerprint: input.contentFingerprint,
      coverDirectoryPath: input.coverDirectoryPath,
      coverPublicBasePath: input.coverPublicBasePath,
      extension,
    });
  } catch {
    return {cover: '', coverThumbnail: ''};
  }
}

function detectImageExtension(buffer: Buffer) {
  if (buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return '.png';
  }

  if (buffer.length >= 3 && buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46) {
    return '.gif';
  }

  if (
    buffer.length >= 12
    && buffer.subarray(0, 4).toString('ascii') === 'RIFF'
    && buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return '.webp';
  }

  return '.jpg';
}

function safeGetCoverImagePath(parser: {getCoverImage(): string}) {
  try {
    return parser.getCoverImage();
  } catch {
    return '';
  }
}

function normalizeRequestedResourcePath(resourcePath: string) {
  const cleaned = resourcePath.trim().replace(/\\/g, '/').replace(/^\/+/, '');

  if (!cleaned) {
    return '';
  }

  const normalized = path.posix.normalize(cleaned);

  if (normalized === '.' || normalized === '..' || normalized.startsWith('../')) {
    return '';
  }

  return normalized;
}

function normalizeMetadataString(value: string | undefined) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeLanguage(value: string | undefined) {
  const normalized = normalizeMetadataString(value);
  return normalized.toLowerCase() === 'unknown' ? '' : normalized;
}

function extractIsbn(identifier: string | undefined) {
  const cleaned = normalizeMetadataString(identifier)
    .replace(/^urn:isbn:/i, '')
    .replace(/[^0-9Xx]/g, '')
    .toUpperCase();

  return cleaned.length === 10 || cleaned.length === 13 ? cleaned : '';
}
