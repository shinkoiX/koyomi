import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import sharp from 'sharp';

import {renderShelfCoverCollage} from './shelfCoverCollageRenderer.js';

test('renders portrait and landscape collages with transparent tracks', async () => {
  const tempDirectoryPath = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), 'koyomi-shelf-collage-test-'),
  );

  try {
    const sourcePaths = await Promise.all(
      [
        {b: 30, g: 20, r: 220},
        {b: 30, g: 180, r: 20},
        {b: 220, g: 30, r: 20},
        {b: 180, g: 20, r: 180},
      ].map(async (background, index) => {
        const sourcePath = path.join(tempDirectoryPath, `${index}.png`);
        await sharp({
          create: {
            background,
            channels: 3,
            height: 300,
            width: 200,
          },
        }).png().toFile(sourcePath);
        return sourcePath;
      }),
    );

    const portrait = await renderShelfCoverCollage({sourcePaths, variant: 'portrait'});
    const landscape = await renderShelfCoverCollage({sourcePaths, variant: 'landscape'});

    assert.deepEqual(
      selectImageShape(await sharp(portrait).metadata()),
      {format: 'webp', height: 720, width: 480},
    );
    assert.deepEqual(
      selectImageShape(await sharp(landscape).metadata()),
      {format: 'webp', height: 480, width: 720},
    );

    const {data, info} = await sharp(portrait).ensureAlpha().raw().toBuffer({resolveWithObject: true});

    assert.equal(selectAlpha(data, info.width, 0, 0), 0);
    assert.equal(selectAlpha(data, info.width, 100, 100), 255);
    assert.equal(selectAlpha(data, info.width, 239, 100), 0);
    assert.equal(selectAlpha(data, info.width, 100, 359), 0);
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
});

function selectImageShape(metadata: sharp.Metadata) {
  return {
    format: metadata.format,
    height: metadata.height,
    width: metadata.width,
  };
}

function selectAlpha(data: Buffer, width: number, x: number, y: number) {
  return data[(y * width + x) * 4 + 3];
}
