import assert from 'node:assert/strict';
import test from 'node:test';

import {readDroppedFiles} from './droppedEpubFiles';

test('recursively flattens files from dropped directories', async () => {
  const first = new File(['first'], 'first.epub');
  const second = new File(['second'], 'second.epub');
  const root = createDirectoryEntry([
    createFileEntry(first),
    createDirectoryEntry([createFileEntry(second)]),
  ]);
  const dataTransfer = {
    files: [],
    items: [{
      kind: 'file',
      webkitGetAsEntry: () => root,
    }],
  } as unknown as DataTransfer;

  assert.deepEqual(
    (await readDroppedFiles(dataTransfer)).map((file) => file.name),
    ['first.epub', 'second.epub'],
  );
});

function createFileEntry(file: File) {
  return {
    file: (resolve: (nextFile: File) => void) => resolve(file),
    isDirectory: false,
    isFile: true,
  };
}

function createDirectoryEntry(entries: Array<ReturnType<typeof createFileEntry> | object>) {
  let hasRead = false;

  return {
    createReader: () => ({
      readEntries: (resolve: (nextEntries: typeof entries) => void) => {
        resolve(hasRead ? [] : entries);
        hasRead = true;
      },
    }),
    isDirectory: true,
    isFile: false,
  };
}
