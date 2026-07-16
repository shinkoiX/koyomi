import assert from 'node:assert/strict';
import test from 'node:test';

import {createBookGateway} from './bookGateway';
import {createLibraryCollectionCache} from './libraryCollectionCache';

test('encodes book route segments and preserves mutation request contracts', async () => {
  const requests: Array<{input: string; init?: RequestInit}> = [];
  const request = async <T>(input: RequestInfo | URL, init?: RequestInit) => {
    requests.push({input: String(input), init});
    return undefined as T;
  };
  const gateway = createBookGateway(createLibraryCollectionCache(), request);

  await gateway.addFavoriteBook('book/1');
  await gateway.markMangaVolumesCompleted('book/1', 'volume 2', 'through');
  await gateway.deleteBook('book/1', {deleteSourceFiles: true});

  assert.deepEqual(requests, [
    {
      input: '/api/books/book%2F1/favorite',
      init: {method: 'PUT'},
    },
    {
      input: '/api/books/book%2F1/manga/volumes/volume%202/completion',
      init: {body: JSON.stringify({scope: 'through'}), method: 'PUT'},
    },
    {
      input: '/api/books/book%2F1',
      init: {body: JSON.stringify({deleteSourceFiles: true}), method: 'DELETE'},
    },
  ]);
});
