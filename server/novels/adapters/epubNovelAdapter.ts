import {getReaderZipArchive, getReaderZipArchiveVersion} from '../../archive/readerZipArchiveCache.js';
import {readEpubChapterStructure, readEpubReaderDocument} from '../../epub/epubChapterReader.js';
import {openLazyEpubReaderDocument} from '../../epub/epubLazyReader.js';
import {scanEpubMetadata} from '../../epub/epubMetadataScanner.js';
import {normalizeZipPath} from '../../epub/epubXmlUtils.js';
import {ReaderBookUnavailableError, ReaderResourceUnavailableError} from '../../readerErrors.js';
import {guessNovelResourceContentType, type NovelFormatAdapter} from '../novelFormatTypes.js';

export const epubNovelAdapter: NovelFormatAdapter = {
  extensions: ['.epub'],

  scanMetadata(input) {
    return scanEpubMetadata({
      contentFingerprint: input.contentFingerprint,
      coverDirectoryPath: input.coverDirectoryPath,
      coverPublicBasePath: input.coverPublicBasePath,
      fallbackTitle: input.fallbackTitle,
      filePath: input.filePath,
      logger: input.logger,
    });
  },

  async readChapterStructure(input) {
    const archive = await getReaderZipArchive(input.bookFile);
    return readEpubChapterStructure(input.bookId, archive, input.fallbackTitle, input.resourceVersion);
  },

  async openLazyDocument(input) {
    const archive = await getReaderZipArchive(input.bookFile);
    const document = await openLazyEpubReaderDocument(
      input.bookId,
      archive,
      input.fallbackTitle,
      input.resourceVersion,
    );

    if (document.chapterSummaries.length === 0) {
      throw new ReaderBookUnavailableError('This EPUB does not contain readable chapters yet.');
    }

    return document;
  },

  async readDocument(input) {
    const archive = await getReaderZipArchive(input.bookFile);
    const document = await readEpubReaderDocument(
      input.bookId,
      archive,
      input.fallbackTitle,
      input.resourceVersion,
    );

    if (document.chapters.length === 0) {
      throw new ReaderBookUnavailableError('This EPUB does not contain readable chapters yet.');
    }

    return document;
  },

  async readResource(bookFile, resourcePath) {
    const zip = await getReaderZipArchive(bookFile);
    const normalizedResourcePath = normalizeZipPath(resourcePath);
    const file = zip.file(normalizedResourcePath);

    if (!file) {
      throw new ReaderResourceUnavailableError(`Book resource not found: ${normalizedResourcePath}`);
    }

    return {
      buffer: await file.async('nodebuffer'),
      contentType: guessNovelResourceContentType(normalizedResourcePath),
      contentVersion: getReaderZipArchiveVersion(bookFile),
      path: normalizedResourcePath,
    };
  },
};
