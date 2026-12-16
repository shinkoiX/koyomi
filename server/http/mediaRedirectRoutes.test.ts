import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import JSZip from 'jszip';
import sharp from 'sharp';

import {withHttpTestServer} from '../testing/httpTestServer.js';

const mainOrigin = 'https://koyomi.example.com';
const altAllowedOrigin = 'https://reader.example.com';
const mediaOrigin = 'https://media.example.com:8443';
const testSecretKey = 'media-redirect-routes-test-secret';

test('enforces auth, signed 302 redirects, anti-loop protection, and CORS across media routes', async (t) => {
  await withTempDirectory(async (tempDirectoryPath) => {
    const originalCwd = process.cwd();
    const managedEnvKeys = [
      'KOYOMI_ALLOWED_ORIGINS',
      'KOYOMI_MEDIA_REDIRECT_ORIGIN',
      'KOYOMI_MEDIA_REDIRECT_SECRET',
      'KOYOMI_MEDIA_REDIRECT_TTL_SECONDS',
      'KOYOMI_PUBLIC_ORIGIN',
      'KOYOMI_SECRET_KEY',
      'KOYOMI_TRUSTED_PROXIES',
    ] as const;
    const savedEnv = new Map(managedEnvKeys.map((key) => [key, process.env[key]]));

    try {
      process.chdir(tempDirectoryPath);
      process.env.KOYOMI_SECRET_KEY = testSecretKey;
      process.env.KOYOMI_PUBLIC_ORIGIN = mainOrigin;
      process.env.KOYOMI_ALLOWED_ORIGINS = altAllowedOrigin;
      process.env.KOYOMI_TRUSTED_PROXIES = '127.0.0.1';
      delete process.env.KOYOMI_MEDIA_REDIRECT_ORIGIN;
      delete process.env.KOYOMI_MEDIA_REDIRECT_SECRET;
      delete process.env.KOYOMI_MEDIA_REDIRECT_TTL_SECONDS;

      const {createAuthSession} = await import('../auth/authService.js');
      const {saveAuthSession} = await import('../auth/authSessionRepository.js');
      const {createBookFile} = await import('../books/bookFileRepository.js');
      const {createBook} = await import('../books/bookRepository.js');
      const {coverAssetsDirectoryPath} = await import('../dataPaths.js');
      const {database} = await import('../database.js');
      const {createShelf} = await import('../library/shelfRepository.js');
      const {createKoyomiApp} = await import('../app.js');
      const {createSignedMediaRedirectUrl} = await import('./mediaRedirect.js');

      const session = createAuthSession(
        {password: 'password', username: 'reader'},
        {
          KOYOMI_AUTH_PASSWORD: 'password',
          KOYOMI_AUTH_USERNAME: 'reader',
          KOYOMI_SECRET_KEY: testSecretKey,
        },
      );
      saveAuthSession(session);

      fs.mkdirSync(coverAssetsDirectoryPath, {recursive: true});
      fs.writeFileSync(path.join(coverAssetsDirectoryPath, 'cover.txt'), 'protected-cover-bytes');

      const novelShelf = createShelf({
        bookType: 'NovelPublished',
        name: 'Novel Shelf',
        uploadsPath: './library/novels',
        watchedPath: '',
      });
      const epubFilePath = path.join(tempDirectoryPath, 'library/novels/sample.epub');
      const epubBytes = await createSampleEpubBuffer();
      fs.mkdirSync(path.dirname(epubFilePath), {recursive: true});
      fs.writeFileSync(epubFilePath, epubBytes);

      const novelBook = createBook({
        author: 'Author',
        contentFingerprint: 'novel-fp-1',
        cover: '/api/assets/covers/cover.txt',
        coverThumbnail: '/api/assets/covers/cover.txt',
        description: '',
        isbn: '',
        language: 'en',
        publishedAt: '',
        publisher: '',
        serialStartedAt: '',
        serialUpdatedAt: '',
        serialUrl: '',
        shelfId: novelShelf.id,
        subjects: [],
        title: 'Sample Novel',
      });
      createBookFile({
        bookId: novelBook.id,
        contentFingerprint: 'novel-fp-1',
        fileMtime: 1,
        fileName: 'sample.epub',
        fileSize: epubBytes.byteLength,
        lastScannedAt: new Date().toISOString(),
        shelfId: novelShelf.id,
        sourceType: 'upload',
        storedPath: './library/novels/sample.epub',
      });

      const mangaShelf = createShelf({
        bookType: 'Manga',
        name: 'Manga Shelf',
        uploadsPath: './library/manga',
        watchedPath: '',
      });
      const cbzFilePath = path.join(tempDirectoryPath, 'library/manga/vol1.cbz');
      const cbzBytes = await createSampleCbzBuffer();
      fs.mkdirSync(path.dirname(cbzFilePath), {recursive: true});
      fs.writeFileSync(cbzFilePath, cbzBytes);

      const mangaBook = createBook({
        author: 'Artist',
        contentFingerprint: 'manga-fp-1',
        cover: '',
        coverThumbnail: '',
        description: '',
        isbn: '',
        language: 'ja',
        publishedAt: '',
        publisher: '',
        serialStartedAt: '',
        serialUpdatedAt: '',
        serialUrl: '',
        shelfId: mangaShelf.id,
        subjects: [],
        title: 'Sample Manga',
      });
      const mangaVolume = createBookFile({
        bookId: mangaBook.id,
        contentFingerprint: 'manga-fp-1',
        fileMtime: 1,
        fileName: 'vol1.cbz',
        fileSize: cbzBytes.byteLength,
        lastScannedAt: new Date().toISOString(),
        shelfId: mangaShelf.id,
        sourceType: 'upload',
        storedPath: './library/manga/vol1.cbz',
      });

      const app = createKoyomiApp();
      const authCookie = `koyomi_session=${session.token}`;
      const mainDomainHeaders = {
        cookie: authCookie,
        'x-forwarded-for': '203.0.113.10',
        'x-forwarded-host': 'koyomi.example.com',
        'x-forwarded-proto': 'https',
      };

      const mediaRoutes = [
        {
          expectedBody: Buffer.from('protected-cover-bytes'),
          path: '/api/assets/covers/cover.txt',
        },
        {
          expectedBody: null,
          path: `/api/books/${mangaBook.id}/manga/volumes/${mangaVolume.id}/pages/0.webp?pageLayout=single&pageTurnDirection=rightToLeft&v=manga-fp-1`,
        },
        {
          expectedBody: await createTinyPngBuffer(),
          path: `/api/books/${novelBook.id}/resource?path=OEBPS%2Fimages%2Fscene.png&v=novel-fp-1`,
        },
        {
          expectedBody: epubBytes,
          path: `/api/books/${novelBook.id}/download`,
        },
        {
          expectedBody: cbzBytes,
          path: `/api/books/${mangaBook.id}/manga/volumes/${mangaVolume.id}/download`,
        },
      ];

      await withHttpTestServer(app, async (baseUrl) => {
        await t.test('behaves identically to baseline with no side effects when unconfigured', async () => {
          delete process.env.KOYOMI_MEDIA_REDIRECT_ORIGIN;

          const unauthResponse = await fetch(`${baseUrl}/api/assets/covers/cover.txt`, {redirect: 'manual'});
          assert.equal(unauthResponse.status, 401);

          // Forged signature parameters do not bypass auth when disabled
          const forgedSigned = createSignedMediaRedirectUrl({
            env: {
              KOYOMI_MEDIA_REDIRECT_ORIGIN: mediaOrigin,
              KOYOMI_SECRET_KEY: testSecretKey,
            },
            originalUrl: '/api/assets/covers/cover.txt',
          })!;
          const forgedUrl = new URL(forgedSigned);
          const bypassAttempt = await fetch(`${baseUrl}${forgedUrl.pathname}${forgedUrl.search}`, {
            redirect: 'manual',
          });
          assert.equal(bypassAttempt.status, 401);

          // Authenticated main-domain request serves 200 directly with no redirect
          const okResponse = await fetch(`${baseUrl}/api/assets/covers/cover.txt`, {
            headers: mainDomainHeaders,
            redirect: 'manual',
          });
          assert.equal(okResponse.status, 200);
          assert.equal(await okResponse.text(), 'protected-cover-bytes');
        });

        await t.test('rejects unauthenticated requests on main and media hosts', async () => {
          process.env.KOYOMI_MEDIA_REDIRECT_ORIGIN = mediaOrigin;

          for (const route of mediaRoutes) {
            const mainUnauth = await fetch(`${baseUrl}${route.path}`, {
              headers: {
                'x-forwarded-for': '203.0.113.10',
                'x-forwarded-host': 'koyomi.example.com',
              },
              redirect: 'manual',
            });
            assert.equal(mainUnauth.status, 401);

            const mediaUnauth = await sendRawHttpRequest(`${baseUrl}${route.path}`, {
              headers: {
                'x-forwarded-host': 'media.example.com:8443',
                'x-forwarded-for': '203.0.113.10',
              },
            });
            assert.equal(mediaUnauth.status, 401);
          }
        });

        await t.test('redirects authenticated main-domain requests with 302 and serves valid signed requests on media host', async () => {
          process.env.KOYOMI_MEDIA_REDIRECT_ORIGIN = mediaOrigin;

          for (const route of mediaRoutes) {
            const redirectResponse = await fetch(`${baseUrl}${route.path}`, {
              headers: mainDomainHeaders,
              redirect: 'manual',
            });
            assert.equal(redirectResponse.status, 302, `Expected 302 for ${route.path}`);
            assert.equal(redirectResponse.headers.get('cache-control'), 'private, no-store');

            const location = redirectResponse.headers.get('location');
            assert.ok(location, `Missing Location header for ${route.path}`);
            const locationUrl = new URL(location);
            assert.equal(locationUrl.origin, mediaOrigin);
            assert.ok(locationUrl.searchParams.get('_exp'));
            assert.ok(locationUrl.searchParams.get('_sig'));

            // Follow onto media host WITHOUT session cookie or Bearer token
            const mediaResponse = await fetch(`${baseUrl}${locationUrl.pathname}${locationUrl.search}`, {
              headers: {
                origin: mainOrigin,
                'x-forwarded-for': '203.0.113.10',
                'x-forwarded-host': 'media.example.com:8443',
                'x-forwarded-proto': 'https',
              },
              redirect: 'manual',
            });
            assert.equal(mediaResponse.status, 200, `Expected 200 on media host for ${route.path}`);
            assert.equal(mediaResponse.headers.get('cross-origin-resource-policy'), 'cross-origin');
            assert.equal(mediaResponse.headers.get('access-control-allow-origin'), mainOrigin);
            assert.notEqual(mediaResponse.headers.get('access-control-allow-origin'), '*');
            assert.equal(mediaResponse.headers.get('access-control-allow-credentials'), 'true');
            assert.match(mediaResponse.headers.get('vary') ?? '', /\borigin\b/i);

            const payload = Buffer.from(await mediaResponse.arrayBuffer());
            if (route.expectedBody) {
              assert.deepEqual(payload, route.expectedBody);
            } else {
              assert.ok(payload.byteLength > 0);
            }

            // HEAD request on main domain redirects and on media host returns 200
            const headRedirect = await fetch(`${baseUrl}${route.path}`, {
              headers: mainDomainHeaders,
              method: 'HEAD',
              redirect: 'manual',
            });
            assert.equal(headRedirect.status, 302);
            const headMedia = await fetch(`${baseUrl}${locationUrl.pathname}${locationUrl.search}`, {
              headers: {
                'x-forwarded-for': '203.0.113.10',
                'x-forwarded-host': 'media.example.com:8443',
              },
              method: 'HEAD',
              redirect: 'manual',
            });
            assert.equal(headMedia.status, 200);
          }

          // Also supports Bearer token authentication on main domain
          const bearerRedirect = await fetch(`${baseUrl}/api/assets/covers/cover.txt`, {
            headers: {
              authorization: `Bearer ${session.token}`,
              'x-forwarded-for': '203.0.113.10',
              'x-forwarded-host': 'koyomi.example.com',
            },
            redirect: 'manual',
          });
          assert.equal(bearerRedirect.status, 302);

          // Manga reader payload directly signs both page imageUrl and raw source-page part imageUrl
          const mangaReaderResponse = await fetch(
            `${baseUrl}/api/books/${mangaBook.id}/manga/reader?volume=${encodeURIComponent(mangaVolume.id)}&pageLayout=single&pageTurnDirection=rightToLeft`,
            {headers: mainDomainHeaders},
          );
          assert.equal(mangaReaderResponse.status, 200);
          const mangaReaderPayload = await mangaReaderResponse.json() as {
            pages: Array<{imageUrl: string; parts?: Array<{imageUrl: string}>}>;
          };
          assert.ok(mangaReaderPayload.pages.length > 0);
          const signedPartUrl = new URL(mangaReaderPayload.pages[0].parts?.[0]?.imageUrl ?? '');
          assert.equal(signedPartUrl.origin, mediaOrigin);
          assert.match(signedPartUrl.pathname, /\/source-pages\/0$/);
          assert.ok(signedPartUrl.searchParams.get('_sig'));

          const rawSourceResponse = await fetch(`${baseUrl}${signedPartUrl.pathname}${signedPartUrl.search}`, {
            headers: {
              origin: mainOrigin,
              'x-forwarded-for': '203.0.113.10',
              'x-forwarded-host': 'media.example.com:8443',
              'x-forwarded-proto': 'https',
            },
            redirect: 'manual',
          });
          assert.equal(rawSourceResponse.status, 200);
          assert.equal(rawSourceResponse.headers.get('access-control-allow-origin'), mainOrigin);
          assert.equal(rawSourceResponse.headers.get('content-type')?.startsWith('image/'), true);
        });

        await t.test('rejects tampered paths, tampered query params, and expired signatures with 401', async () => {
          process.env.KOYOMI_MEDIA_REDIRECT_ORIGIN = mediaOrigin;

          const resourceRedirect = await fetch(
            `${baseUrl}/api/books/${novelBook.id}/resource?path=OEBPS%2Fimages%2Fscene.png&v=novel-fp-1`,
            {headers: mainDomainHeaders, redirect: 'manual'},
          );
          const locationUrl = new URL(resourceRedirect.headers.get('location')!);

          // Tampered query parameter
          const tamperedQueryUrl = new URL(locationUrl.toString());
          tamperedQueryUrl.searchParams.set('path', 'META-INF/container.xml');
          const tamperedQueryResponse = await fetch(
            `${baseUrl}${tamperedQueryUrl.pathname}${tamperedQueryUrl.search}`,
            {headers: {'x-forwarded-host': 'media.example.com:8443'}, redirect: 'manual'},
          );
          assert.equal(tamperedQueryResponse.status, 401);

          // Tampered path (different bookId)
          const tamperedPathResponse = await fetch(
            `${baseUrl}/api/books/other-book/resource${locationUrl.search}`,
            {headers: {'x-forwarded-host': 'media.example.com:8443'}, redirect: 'manual'},
          );
          assert.equal(tamperedPathResponse.status, 401);

          // Tampered signature
          const tamperedSigUrl = new URL(locationUrl.toString());
          tamperedSigUrl.searchParams.set('_sig', 'tampered_signature_value');
          const tamperedSigResponse = await fetch(
            `${baseUrl}${tamperedSigUrl.pathname}${tamperedSigUrl.search}`,
            {headers: {'x-forwarded-host': 'media.example.com:8443'}, redirect: 'manual'},
          );
          assert.equal(tamperedSigResponse.status, 401);

          // Expired signature
          const expiredSigned = createSignedMediaRedirectUrl({
            nowMs: Date.now() - 30_000_000,
            originalUrl: '/api/assets/covers/cover.txt',
          })!;
          const expiredUrl = new URL(expiredSigned);
          const expiredResponse = await fetch(`${baseUrl}${expiredUrl.pathname}${expiredUrl.search}`, {
            headers: {'x-forwarded-host': 'media.example.com:8443'},
            redirect: 'manual',
          });
          assert.equal(expiredResponse.status, 401);
        });

        await t.test('prevents redirect loops on media host and direct LAN/loopback clients', async () => {
          process.env.KOYOMI_MEDIA_REDIRECT_ORIGIN = mediaOrigin;

          // Request already targeting media Host (sent via node:http because fetch drops Host override)
          const mediaHostResponse = await sendRawHttpRequest(`${baseUrl}/api/assets/covers/cover.txt`, {
            headers: {
              cookie: authCookie,
              host: 'media.example.com:8443',
              'x-forwarded-for': '203.0.113.10',
            },
          });
          assert.equal(mediaHostResponse.status, 200);
          assert.equal(mediaHostResponse.body.toString('utf8'), 'protected-cover-bytes');

          // Request with X-Forwarded-Host equal to media host
          const forwardedMediaHostResponse = await fetch(`${baseUrl}/api/assets/covers/cover.txt`, {
            headers: {
              cookie: authCookie,
              'x-forwarded-for': '203.0.113.10',
              'x-forwarded-host': 'media.example.com:8443',
            },
            redirect: 'manual',
          });
          assert.equal(forwardedMediaHostResponse.status, 200);

          // LAN client behind trusted proxy does not redirect
          const lanClientResponse = await fetch(`${baseUrl}/api/assets/covers/cover.txt`, {
            headers: {
              cookie: authCookie,
              'x-forwarded-for': '192.168.1.42',
              'x-forwarded-host': 'koyomi.example.com',
            },
            redirect: 'manual',
          });
          assert.equal(lanClientResponse.status, 200);

          // Direct loopback access without forwarded IP does not redirect
          delete process.env.KOYOMI_TRUSTED_PROXIES;
          const loopbackResponse = await fetch(`${baseUrl}/api/assets/covers/cover.txt`, {
            headers: {
              cookie: authCookie,
            },
            redirect: 'manual',
          });
          assert.equal(loopbackResponse.status, 200);
          process.env.KOYOMI_TRUSTED_PROXIES = '127.0.0.1';
        });

        await t.test('rejects signature auth bypass on non-media APIs and unsafe methods', async () => {
          process.env.KOYOMI_MEDIA_REDIRECT_ORIGIN = mediaOrigin;

          const redirectResponse = await fetch(`${baseUrl}/api/books/${novelBook.id}/download`, {
            headers: mainDomainHeaders,
            redirect: 'manual',
          });
          const signedUrl = new URL(redirectResponse.headers.get('location')!);

          for (const forbiddenTarget of [
            {method: 'GET', path: `/api/catalog${signedUrl.search}`},
            {method: 'GET', path: `/api/books/${novelBook.id}${signedUrl.search}`},
            {method: 'GET', path: `/api/settings/translation${signedUrl.search}`},
            {method: 'GET', path: `/api/shelves${signedUrl.search}`},
            {method: 'GET', path: `/api/shelves/${novelShelf.id}/covers${signedUrl.search}`},
            {method: 'POST', path: `/api/books/${novelBook.id}/download${signedUrl.search}`},
            {method: 'DELETE', path: `/api/books/${novelBook.id}${signedUrl.search}`},
            {method: 'PUT', path: `/api/books/${novelBook.id}/favorite${signedUrl.search}`},
          ]) {
            const response = await fetch(`${baseUrl}${forbiddenTarget.path}`, {
              headers: {
                'x-forwarded-host': 'media.example.com:8443',
                origin: mainOrigin,
              },
              method: forbiddenTarget.method,
              redirect: 'manual',
            });
            assert.equal(
              response.status,
              401,
              `Expected 401 on ${forbiddenTarget.method} ${forbiddenTarget.path}, got ${response.status}`,
            );
          }
        });

        await t.test('handles CORS preflight, allowed origins, Vary, and CORP headers on media routes', async () => {
          process.env.KOYOMI_MEDIA_REDIRECT_ORIGIN = mediaOrigin;

          // OPTIONS preflight for KOYOMI_PUBLIC_ORIGIN and KOYOMI_ALLOWED_ORIGINS
          for (const allowedOrigin of [mainOrigin, altAllowedOrigin]) {
            const preflightResponse = await fetch(
              `${baseUrl}/api/books/${mangaBook.id}/manga/volumes/${mangaVolume.id}/pages/0.webp`,
              {
                headers: {
                  'access-control-request-method': 'GET',
                  'x-forwarded-host': 'media.example.com:8443',
                  origin: allowedOrigin,
                },
                method: 'OPTIONS',
              },
            );
            assert.equal(preflightResponse.status, 204);
            assert.equal(preflightResponse.headers.get('access-control-allow-origin'), allowedOrigin);
            assert.equal(preflightResponse.headers.get('access-control-allow-credentials'), 'true');
            assert.equal(preflightResponse.headers.get('cross-origin-resource-policy'), 'cross-origin');
            assert.match(preflightResponse.headers.get('vary') ?? '', /\borigin\b/i);
          }

          // OPTIONS preflight rejects untrusted origin
          const evilPreflight = await fetch(`${baseUrl}/api/assets/covers/cover.txt`, {
            headers: {
              'access-control-request-method': 'GET',
              'x-forwarded-host': 'media.example.com:8443',
              origin: 'https://evil.example',
            },
            method: 'OPTIONS',
          });
          assert.equal(evilPreflight.status, 403);
          assert.equal(evilPreflight.headers.get('access-control-allow-origin'), null);

          // Signed GET from allowed secondary origin reflects exact origin (not *)
          const signedDownload = createSignedMediaRedirectUrl({
            originalUrl: `/api/books/${novelBook.id}/download`,
          })!;
          const signedDownloadUrl = new URL(signedDownload);
          const corsDownloadResponse = await fetch(
            `${baseUrl}${signedDownloadUrl.pathname}${signedDownloadUrl.search}`,
            {
              headers: {
                'x-forwarded-host': 'media.example.com:8443',
                origin: altAllowedOrigin,
              },
              redirect: 'manual',
            },
          );
          assert.equal(corsDownloadResponse.status, 200);
          assert.equal(corsDownloadResponse.headers.get('access-control-allow-origin'), altAllowedOrigin);
          assert.equal(corsDownloadResponse.headers.get('access-control-allow-credentials'), 'true');
          assert.equal(corsDownloadResponse.headers.get('cross-origin-resource-policy'), 'cross-origin');
          assert.match(corsDownloadResponse.headers.get('access-control-expose-headers') ?? '', /Content-Disposition/);
          assert.match(corsDownloadResponse.headers.get('vary') ?? '', /\borigin\b/i);

          // Signed GET from untrusted origin omits Allow-Origin while preserving Vary: Origin
          const untrustedOriginResponse = await fetch(
            `${baseUrl}${signedDownloadUrl.pathname}${signedDownloadUrl.search}`,
            {
              headers: {
                'x-forwarded-host': 'media.example.com:8443',
                origin: 'https://evil.example',
              },
              redirect: 'manual',
            },
          );
          assert.equal(untrustedOriginResponse.status, 200);
          assert.equal(untrustedOriginResponse.headers.get('access-control-allow-origin'), null);
          assert.match(untrustedOriginResponse.headers.get('vary') ?? '', /\borigin\b/i);
        });

        await t.test('supports dedicated KOYOMI_MEDIA_REDIRECT_SECRET override', async () => {
          process.env.KOYOMI_MEDIA_REDIRECT_ORIGIN = mediaOrigin;
          process.env.KOYOMI_MEDIA_REDIRECT_SECRET = 'dedicated-media-secret';

          const redirectResponse = await fetch(`${baseUrl}/api/assets/covers/cover.txt`, {
            headers: mainDomainHeaders,
            redirect: 'manual',
          });
          assert.equal(redirectResponse.status, 302);
          const locationUrl = new URL(redirectResponse.headers.get('location')!);

          const mediaOk = await fetch(`${baseUrl}${locationUrl.pathname}${locationUrl.search}`, {
            headers: {'x-forwarded-host': 'media.example.com:8443'},
            redirect: 'manual',
          });
          assert.equal(mediaOk.status, 200);

          // Signed only with KOYOMI_SECRET_KEY fails when override is active
          const wrongSecretSigned = createSignedMediaRedirectUrl({
            env: {
              KOYOMI_MEDIA_REDIRECT_ORIGIN: mediaOrigin,
              KOYOMI_SECRET_KEY: testSecretKey,
            },
            originalUrl: '/api/assets/covers/cover.txt',
          })!;
          const wrongSecretUrl = new URL(wrongSecretSigned);
          const mediaRejected = await fetch(`${baseUrl}${wrongSecretUrl.pathname}${wrongSecretUrl.search}`, {
            headers: {'x-forwarded-host': 'media.example.com:8443'},
            redirect: 'manual',
          });
          assert.equal(mediaRejected.status, 401);
          delete process.env.KOYOMI_MEDIA_REDIRECT_SECRET;
        });

        await t.test('follows 302 redirect across distinct origin ports with CORS and signed verification', async () => {
          await withHttpTestServer(app, async (mediaBaseUrl) => {
            process.env.KOYOMI_MEDIA_REDIRECT_ORIGIN = mediaBaseUrl;
            process.env.KOYOMI_ALLOWED_ORIGINS = `${altAllowedOrigin},${baseUrl}`;

            const followedResponse = await fetch(
              `${baseUrl}/api/books/${mangaBook.id}/manga/volumes/${mangaVolume.id}/pages/0.webp?pageLayout=single&pageTurnDirection=rightToLeft&v=manga-fp-1`,
              {
                credentials: 'same-origin',
                headers: {
                  cookie: authCookie,
                  origin: baseUrl,
                  'x-forwarded-for': '203.0.113.10',
                },
                redirect: 'follow',
              },
            );

            assert.equal(followedResponse.status, 200);
            assert.equal(followedResponse.redirected, true);
            assert.ok(followedResponse.url.startsWith(`${mediaBaseUrl}/api/books/`));
            assert.equal(followedResponse.headers.get('access-control-allow-origin'), baseUrl);
            assert.notEqual(followedResponse.headers.get('access-control-allow-origin'), '*');
            assert.equal(followedResponse.headers.get('access-control-allow-credentials'), 'true');
            assert.equal(followedResponse.headers.get('cross-origin-resource-policy'), 'cross-origin');
            assert.ok((await followedResponse.arrayBuffer()).byteLength > 0);

            // Also verify credentials: 'include' does not collide with wildcard Allow-Origin
            const includeCredsResponse = await fetch(
              `${baseUrl}/api/assets/covers/cover.txt`,
              {
                credentials: 'include',
                headers: {
                  cookie: authCookie,
                  origin: baseUrl,
                  'x-forwarded-for': '203.0.113.10',
                },
                redirect: 'follow',
              },
            );
            assert.equal(includeCredsResponse.status, 200);
            assert.equal(includeCredsResponse.redirected, true);
            assert.equal(includeCredsResponse.headers.get('access-control-allow-origin'), baseUrl);
            assert.equal(includeCredsResponse.headers.get('access-control-allow-credentials'), 'true');
            assert.equal(await includeCredsResponse.text(), 'protected-cover-bytes');
          });
        });
      });

      database.close();
    } finally {
      process.chdir(originalCwd);
      for (const [key, value] of savedEnv) {
        if (value === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = value;
        }
      }
    }
  });
});

async function createTinyPngBuffer() {
  return await sharp({
    create: {
      background: {alpha: 1, b: 200, g: 120, r: 60},
      channels: 4,
      height: 16,
      width: 16,
    },
  }).png().toBuffer();
}

async function createSampleEpubBuffer() {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', {compression: 'STORE'});
  zip.file('META-INF/container.xml', `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`);
  zip.file('OEBPS/content.opf', `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="uid">urn:uuid:media-redirect-test</dc:identifier>
    <dc:title>Sample Novel</dc:title>
  </metadata>
  <manifest>
    <item id="ch1" href="chapter1.xhtml" media-type="application/xhtml+xml"/>
    <item id="img1" href="images/scene.png" media-type="image/png"/>
  </manifest>
  <spine>
    <itemref idref="ch1"/>
  </spine>
</package>`);
  zip.file('OEBPS/chapter1.xhtml', `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml">
  <body><p><img src="images/scene.png" alt="Scene"/></p></body>
</html>`);
  zip.file('OEBPS/images/scene.png', await createTinyPngBuffer());
  return await zip.generateAsync({type: 'nodebuffer'});
}

async function createSampleCbzBuffer() {
  const zip = new JSZip();
  zip.file('001.png', await createTinyPngBuffer());
  return await zip.generateAsync({type: 'nodebuffer'});
}

async function withTempDirectory(run: (tempDirectoryPath: string) => Promise<void>) {
  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-media-redirect-routes-test-'));

  try {
    await run(tempDirectoryPath);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}

async function sendRawHttpRequest(
  targetUrl: string,
  options: {headers?: Record<string, string>; method?: string} = {},
): Promise<{body: Buffer; headers: http.IncomingHttpHeaders; status: number}> {
  const url = new URL(targetUrl);

  return await new Promise((resolve, reject) => {
    const request = http.request(
      {
        headers: options.headers,
        hostname: url.hostname,
        method: options.method ?? 'GET',
        path: `${url.pathname}${url.search}`,
        port: Number(url.port),
      },
      (response) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => {
          resolve({
            body: Buffer.concat(chunks),
            headers: response.headers,
            status: response.statusCode ?? 0,
          });
        });
      },
    );

    request.on('error', reject);
    request.end();
  });
}
