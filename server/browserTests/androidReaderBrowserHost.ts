import express from 'express';
import type {Server} from 'node:http';
import type {AddressInfo} from 'node:net';
import path from 'node:path';

import {androidReaderTallImage} from './androidReaderBrowserFixture.js';

export async function startAndroidReaderBrowserHost() {
  const app = express();
  const image = Buffer.from(androidReaderTallImage.split(',')[1], 'base64');
  let releaseImage = () => {};
  let imageReady = Promise.resolve();
  let imageSequence = 0;

  app.get('/test-tall-image.svg', async (_request, response) => {
    await imageReady;
    response.type('svg').send(image);
  });
  app.use(express.static(path.resolve(import.meta.dirname,
    '../../android/feature/reader/src/main/assets/reader')));
  const server = await new Promise<Server>((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
  });
  const address = server.address() as AddressInfo;
  const url = `http://127.0.0.1:${address.port}`;

  return {
    url,
    deferImage() {
      imageReady = new Promise<void>((resolve) => { releaseImage = resolve; });
      return {
        url: `${url}/test-tall-image.svg?image=${++imageSequence}`,
        release: releaseImage,
      };
    },
    async close() {
      releaseImage();
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    },
  };
}

export type AndroidReaderBrowserHost = Awaited<ReturnType<typeof startAndroidReaderBrowserHost>>;
