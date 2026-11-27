import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getAllowedShelfFileExtensions,
  getFileExtension,
  getShelfFileCompatibilityError,
  getShelfUploadAccept,
  isShelfFileCompatible,
} from './shelfFileCompatibility.js';

test('supports expected novel and manga file extensions', () => {
  assert.deepEqual(getAllowedShelfFileExtensions('NovelPublished'), ['.epub', '.txt', '.azw3', '.mobi']);
  assert.deepEqual(getAllowedShelfFileExtensions('NovelWeb'), ['.epub', '.txt', '.azw3', '.mobi']);
  assert.deepEqual(
    getAllowedShelfFileExtensions('Manga'),
    ['.cbz', '.zip', '.cbr', '.rar', '.cb7', '.7z', '.epub', '.pdf'],
  );

  for (const novelFile of ['story.epub', 'story.TXT', 'nested/book.azw3', 'dir\\novel.mobi']) {
    assert.equal(isShelfFileCompatible('NovelPublished', novelFile), true);
    assert.equal(isShelfFileCompatible('NovelWeb', novelFile), true);
  }

  for (const rejectedNovelFile of ['manga.cbz', 'manga.rar', 'manga.7z', 'scan.pdf', 'noext']) {
    assert.equal(isShelfFileCompatible('NovelPublished', rejectedNovelFile), false);
  }

  for (const mangaFile of [
    'vol1.cbz',
    'vol2.zip',
    'vol3.cbr',
    'vol4.RAR',
    'vol5.cb7',
    'vol6.7z',
    'vol7.epub',
    'vol8.PDF',
  ]) {
    assert.equal(isShelfFileCompatible('Manga', mangaFile), true);
  }

  for (const rejectedMangaFile of ['notes.txt', 'book.mobi', 'book.azw3']) {
    assert.equal(isShelfFileCompatible('Manga', rejectedMangaFile), false);
  }

  assert.equal(getFileExtension('folder/book.AZW3'), '.azw3');
  assert.equal(getFileExtension('.hidden'), '');
  assert.equal(getShelfUploadAccept('NovelPublished'), '.epub,.txt,.azw3,.mobi');
  assert.equal(getShelfUploadAccept('Manga'), '.cbz,.zip,.cbr,.rar,.cb7,.7z,.epub,.pdf');
  assert.match(getShelfFileCompatibilityError('NovelPublished'), /\.EPUB, \.TXT, \.AZW3, \.MOBI/);
  assert.match(getShelfFileCompatibilityError('Manga'), /\.CBZ, \.ZIP, \.CBR, \.RAR, \.CB7, \.7Z, \.EPUB, \.PDF/);
});
