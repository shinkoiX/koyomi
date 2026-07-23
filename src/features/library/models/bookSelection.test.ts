import assert from 'node:assert/strict';
import test from 'node:test';

import type {LibraryBook} from './bookTypes';
import {selectBook, toggleBookSelection, updateSelectedBooks} from './bookSelection';

test('selects a book and refreshes its selected record', () => {
  const book = createBook('book-a');
  const selected = selectBook(new Map(), book);
  const refreshed = selectBook(selected, {...book, isFavorite: true});

  assert.equal(refreshed.size, 1);
  assert.equal(refreshed.get(book.id)?.isFavorite, true);
});

test('toggles books in and out of the selection', () => {
  const book = createBook('book-a');
  const selected = toggleBookSelection(new Map(), book);
  const cleared = toggleBookSelection(selected, book);

  assert.deepEqual([...selected.keys()], [book.id]);
  assert.equal(cleared.size, 0);
});

test('updates selected book state without clearing the selection', () => {
  const book = createBook('book-a');
  const selected = selectBook(new Map(), book);
  const updated = updateSelectedBooks(selected, (candidate) => ({
    ...candidate,
    isCompleted: true,
  }));

  assert.equal(updated.size, 1);
  assert.equal(updated.get(book.id)?.isCompleted, true);
});

function createBook(id: string): LibraryBook {
  return {
    author: 'Author',
    bookType: 'NovelPublished',
    cover: '',
    id,
    isCompleted: false,
    isFavorite: false,
    shelfId: 'shelf',
    title: 'Title',
  };
}
