import assert from 'node:assert/strict';
import test from 'node:test';

import {fetchMangaPageImage} from './mangaMedia';

const volume = '/api/books/book/manga/volumes/volume';

test('expired manga sources renew on the API origin with the original fingerprint and abort signal', async (t) => {
  const {signal} = new AbortController();
  const requests: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    requests.push(url);
    assert.equal(options.signal, signal);
    assert.equal(options.credentials, 'same-origin');
    return new Response();
  });

  await fetchMangaPageImage(`https://media.example${volume}/source-pages/2?v=hash&_exp=1&_sig=old`, signal);
  assert.deepEqual(requests, [`${volume}/source-pages/2?v=hash`]);
});

test('only rejected signed manga images retry once and keep the layout query', async (t) => {
  const requests: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    requests.push(url);
    return new Response(null, {status: 401});
  });
  const path = `${volume}/pages/4.webp?pageLayout=double&pageTurnDirection=rightToLeft`;
  const signed = `https://media.example${path}&_exp=9999999999&_sig=test`;
  const unrelated = 'https://media.example/other?_sig=test&_exp=1';
  assert.equal((await fetchMangaPageImage(signed)).status, 401);
  await fetchMangaPageImage(unrelated);
  await fetchMangaPageImage(path);
  assert.deepEqual(requests, [signed, path, unrelated, path]);
});
