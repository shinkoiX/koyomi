import assert from 'node:assert/strict';
import test from 'node:test';

import {
  extractAiIsbnVolume,
  hasMatchingAiIsbnVolume,
  isValidAiIsbn,
  normalizeAiIsbn,
  normalizeAiIsbnResult,
} from './aiIsbn/aiIsbnMatching.js';
import {buildAiMetadataPrompt} from './aiIsbn/aiIsbnPrompt.js';
import {requestAiMetadata} from './aiIsbn/aiIsbnRequests.js';

test('validates and normalizes AI ISBN results', () => {
  assert.equal(normalizeAiIsbn('ISBN 978-1-4028-9462-6'), '9781402894626');
  assert.equal(isValidAiIsbn('978-1-4028-9462-6'), true);
  assert.equal(isValidAiIsbn('0-306-40615-2'), true);
  assert.equal(isValidAiIsbn('978-1-4028-9462-7'), false);
  assert.equal(isValidAiIsbn('12345'), false);

  assert.deepEqual(normalizeAiIsbnResult({
    confidence: 0.92,
    isbn: '978-1-4028-9462-6',
  }), {
    confidence: 0.92,
    isbn: '9781402894626',
  });
  assert.equal(normalizeAiIsbnResult({confidence: 0.84, isbn: '9781402894626'}), null);
  assert.equal(normalizeAiIsbnResult({confidence: 0.95, isbn: '9781402894627'}), null);
});

test('matches AI ISBN candidate volume against library title volume', () => {
  assert.equal(extractAiIsbnVolume('ノーゲーム・ノーライフ ７　ゲーマー兄妹たちは定石を覆すそうです'), 7);
  assert.equal(extractAiIsbnVolume('ノーゲーム・ノーライフ. 8 (ゲーマーたちは布石を継いでいくそうです)'), 8);
  assert.equal(extractAiIsbnVolume('サイレント・ウィッチ IX 沈黙の魔女の隠しごと'), 9);
  assert.equal(extractAiIsbnVolume('無職転生 : 異世界行ったら本気だす. 5'), 5);

  assert.equal(hasMatchingAiIsbnVolume({
    candidateTitle: 'ノーゲーム・ノーライフ. 8 (ゲーマーたちは布石を継いでいくそうです)',
    fallbackTitle: 'ノーゲーム・ノーライフ ７　ゲーマー兄妹たちは定石を覆すそうです',
    title: 'ノーゲーム・ノーライフ ７　ゲーマー兄妹たちは定石を覆すそうです',
  }), false);
  assert.equal(hasMatchingAiIsbnVolume({
    candidateTitle: '無職転生 : 異世界行ったら本気だす. 5',
    fallbackTitle: '無職転生 ～異世界行ったら本気だす～ 5  (MFブックス)',
    title: '無職転生 ～異世界行ったら本気だす～ 5 無職転生 ～異世界行ったら本気だす～ (MFブックス)',
  }), true);
});

test('constrains and normalizes AI metadata output format', async () => {
  const prompt = buildAiMetadataPrompt({
    author: 'Manual Author',
    fallbackTitle: 'ノーゲーム・ノーライフ 7 ゲーマー兄妹たちは定石を覆すそうです',
    isbn: '',
    shelfType: 'NovelPublished',
    title: 'ノーゲーム・ノーライフ 7',
  });

  assert.ok(prompt.includes('"title":"","author":"","publisher":""'));
  assert.ok(prompt.includes('title: the official full title exactly as the publisher/bookstore lists it'));
  assert.ok(!prompt.includes('"volume"'));
  assert.ok(!prompt.includes('"subtitle"'));
  assert.ok(prompt.includes('description: official publisher/bookstore synopsis when available'));
  assert.ok(prompt.includes('publishedAt: Gregorian date in ISO format'));

  const originalFetch = globalThis.fetch;

  globalThis.fetch = async () => {
    return new Response([
      'data: ',
      JSON.stringify({
        delta: JSON.stringify({
          author: '榎宮祐／田中ロミオ, abec (illust)',
          confidence: 0.93,
          description: 'Description.',
          isbn: '978-1-4028-9462-6',
          language: 'ja',
          publishedAt: '2026年6月5日',
          publisher: 'KADOKAWA',
          title: 'ノーゲーム・ノーライフ 7 ゲーマー兄妹たちは定石を覆すそうです',
        }),
        type: 'response.output_text.delta',
      }),
      '\n\n',
    ].join(''), {
      headers: {'Content-Type': 'text/event-stream'},
      status: 200,
    });
  };

  try {
    const metadata = await requestAiMetadata({
      apiKey: 'test-key',
      baseUrl: 'https://openai-compatible.example.test/v1',
      concurrency: 3,
      model: 'gpt-isbn',
      timeoutMs: 300_000,
    }, prompt);

    assert.equal(metadata?.author, '榎宮祐 / 田中ロミオ / abec (illust)');
    assert.equal(metadata?.description, 'Description.');
    assert.equal(metadata?.publishedAt, '2026-06-05');
    assert.equal(metadata?.title, 'ノーゲーム・ノーライフ 7 ゲーマー兄妹たちは定石を覆すそうです');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
