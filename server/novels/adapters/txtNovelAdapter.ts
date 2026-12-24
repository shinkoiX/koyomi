import fs from 'node:fs';

import {resolveStoredShelfPath} from '../../pathUtils.js';
import {ReaderBookUnavailableError, ReaderResourceUnavailableError} from '../../readerErrors.js';
import type {NovelFormatAdapter} from '../novelFormatTypes.js';
import {extractTxtMetadataHints, splitTxtIntoChapters} from '../txt/txtChapterSplitter.js';
import {decodeTextBuffer} from '../txt/txtEncoding.js';

export const txtNovelAdapter: NovelFormatAdapter = {
  extensions: ['.txt'],

  async scanMetadata(input) {
    const buffer = await fs.promises.readFile(input.filePath);
    const decodedText = decodeTextBuffer(buffer);
    const hints = extractTxtMetadataHints(decodedText, input.fallbackTitle);

    return {
      author: hints.author,
      cover: '',
      coverThumbnail: '',
      description: '',
      isbn: '',
      language: '',
      publishedAt: '',
      publisher: '',
      serialStartedAt: '',
      serialUpdatedAt: '',
      serialUrl: '',
      subjects: [],
      title: hints.title,
    };
  },

  async readChapterStructure(input) {
    const filePath = resolveStoredShelfPath(input.bookFile.storedPath);
    const buffer = await fs.promises.readFile(filePath);
    const decodedText = decodeTextBuffer(buffer);

    if (!decodedText.trim()) {
      throw new ReaderBookUnavailableError('This TXT file does not contain readable content.');
    }

    return splitTxtIntoChapters(decodedText, input.fallbackTitle);
  },

  async readDocument(input) {
    return {bookStylesheet: '', chapters: await this.readChapterStructure(input)};
  },

  async readResource() {
    throw new ReaderResourceUnavailableError('TXT books do not contain embedded resources.');
  },
};
