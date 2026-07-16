import path from 'node:path';

import {createBookFile} from '../books/bookFileRepository.js';
import {createBook} from '../books/bookRepository.js';
import {createShelf} from '../library/shelfRepository.js';

const browserPerformanceBookCount = 180;

export function createClientBrowserPerformanceFixture(rootDirectoryPath: string) {
  const shelf = createShelf({
    bookType: 'NovelPublished',
    name: 'Browser Performance Shelf',
    uploadsPath: path.join(rootDirectoryPath, 'library', 'uploads'),
    watchedPath: path.join(rootDirectoryPath, 'library', 'watched'),
  });
  const timestamp = new Date().toISOString();

  for (let index = 0; index < browserPerformanceBookCount; index += 1) {
    const paddedIndex = String(index + 1).padStart(3, '0');
    const fingerprint = `browser-performance-${paddedIndex}`;
    const book = createBook({
      author: `Author ${paddedIndex}`,
      contentFingerprint: fingerprint,
      cover: '',
      coverThumbnail: '',
      description: `Deterministic browser performance fixture ${paddedIndex}.`,
      isbn: '',
      language: 'en',
      publishedAt: '',
      publisher: '',
      serialStartedAt: '',
      serialUpdatedAt: '',
      serialUrl: '',
      shelfId: shelf.id,
      subjects: ['Performance'],
      title: `Browser Performance Book ${paddedIndex}`,
    });

    createBookFile({
      bookId: book.id,
      contentFingerprint: fingerprint,
      fileMtime: index + 1,
      fileName: `browser-performance-${paddedIndex}.epub`,
      fileSize: 1024,
      lastScannedAt: timestamp,
      shelfId: shelf.id,
      sourceType: 'upload',
      storedPath: `browser-performance-${paddedIndex}.epub`,
    });
  }
}
