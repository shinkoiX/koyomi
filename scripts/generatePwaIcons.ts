import assert from 'node:assert/strict';
import {mkdir, readdir, rm} from 'node:fs/promises';
import path from 'node:path';

import sharp from 'sharp';

import {brandAssets} from '../src/app/pwa/brandAssets.ts';
import {designTokens} from '../src/theme/generatedTokens.ts';

const projectRoot = process.cwd();
const masterArtworkPath = path.join(projectRoot, 'design/branding/koyomi-mark.png');
const iconsDirectoryPath = path.join(projectRoot, 'public/icons');
const adaptiveIconBackground = designTokens.colors.surface;

type IconKind = 'transparent' | 'adaptive';

interface IconDefinition {
  artworkScale?: number;
  fileName: string;
  kind: IconKind;
  size: number;
}

const iconDefinitions: IconDefinition[] = [
  {fileName: path.basename(brandAssets.favicon16), kind: 'transparent', size: 16},
  {fileName: path.basename(brandAssets.favicon32), kind: 'transparent', size: 32},
  {fileName: path.basename(brandAssets.pwaIcon192), kind: 'transparent', size: 192},
  {fileName: path.basename(brandAssets.pwaIcon512), kind: 'transparent', size: 512},
  {fileName: path.basename(brandAssets.pwaIcon1024), kind: 'transparent', size: 1024},
  {
    artworkScale: 0.76,
    fileName: path.basename(brandAssets.pwaMaskableIcon192),
    kind: 'adaptive',
    size: 192,
  },
  {
    artworkScale: 0.76,
    fileName: path.basename(brandAssets.pwaMaskableIcon512),
    kind: 'adaptive',
    size: 512,
  },
  {
    artworkScale: 0.76,
    fileName: path.basename(brandAssets.pwaMaskableIcon1024),
    kind: 'adaptive',
    size: 1024,
  },
  {artworkScale: 0.82, fileName: path.basename(brandAssets.appleTouchIcon), kind: 'adaptive', size: 180},
];

const checkOnly = process.argv.includes('--check');

if (!checkOnly) {
  await removeOutdatedGeneratedIcons();
  await generateIcons();
}

await validateTransparentArtwork(masterArtworkPath);

for (const definition of iconDefinitions) {
  await validateIcon(definition);
}

console.log(`${checkOnly ? 'Validated' : 'Generated and validated'} ${iconDefinitions.length} PWA icon assets.`);

async function removeOutdatedGeneratedIcons() {
  await mkdir(iconsDirectoryPath, {recursive: true});
  const expectedFileNames = new Set(iconDefinitions.map(({fileName}) => fileName));
  const generatedIconFilePattern = /^(?:apple-touch-icon(?:-v\d+)?|favicon(?:-v\d+)?-(?:16x16|32x32)|pwa-icon(?:-maskable)?(?:-v\d+)?-(?:192x192|512x512|1024x1024))\.png$/;
  const fileNames = await readdir(iconsDirectoryPath);

  await Promise.all(fileNames
    .filter((fileName) => generatedIconFilePattern.test(fileName) && !expectedFileNames.has(fileName))
    .map((fileName) => rm(path.join(iconsDirectoryPath, fileName))));
}

async function generateIcons() {
  await mkdir(iconsDirectoryPath, {recursive: true});

  await Promise.all(iconDefinitions.map(async (definition) => {
    const outputPath = path.join(iconsDirectoryPath, definition.fileName);

    if (definition.kind === 'transparent') {
      await generateTransparentIcon(definition.size, outputPath);
      return;
    }

    const artwork = await renderArtwork(
      Math.round(definition.size * definition.artworkScale!),
      definition.size,
    );

    await sharp({
      create: {
        background: adaptiveIconBackground,
        channels: 4,
        height: definition.size,
        width: definition.size,
      },
    })
      .composite([{gravity: 'center', input: artwork}])
      .flatten({background: adaptiveIconBackground})
      .png({compressionLevel: 9})
      .toFile(outputPath);
  }));
}

async function generateTransparentIcon(size: number, outputPath: string) {
  const artworkSize = Math.max(1, Math.round(size * 0.94));
  const artwork = await renderArtwork(artworkSize, size);
  const {data, info} = await sharp({
    create: {
      background: {alpha: 0, b: 0, g: 0, r: 0},
      channels: 4,
      height: size,
      width: size,
    },
  })
    .composite([{gravity: 'center', input: artwork}])
    .ensureAlpha()
    .raw()
    .toBuffer({resolveWithObject: true});

  for (let offset = 0; offset < data.length; offset += info.channels) {
    const alpha = data[offset + 3];
    const red = unpremultiplyChannel(data[offset], alpha);
    const green = unpremultiplyChannel(data[offset + 1], alpha);
    const blue = unpremultiplyChannel(data[offset + 2], alpha);
    const isGreenFringe = alpha < 255 && green > red + 16 && green > blue + 16;

    if (alpha <= 8 || isGreenFringe) {
      data.fill(0, offset, offset + info.channels);
      continue;
    }

    data[offset] = red;
    data[offset + 1] = green;
    data[offset + 2] = blue;
  }

  await sharp(data, {
    raw: {
      channels: 4,
      height: info.height,
      premultiplied: false,
      width: info.width,
    },
  })
    .png({compressionLevel: 9})
    .toFile(outputPath);
}

async function renderArtwork(artworkSize: number, outputSize: number) {
  return sharp(masterArtworkPath)
    .trim({background: {alpha: 0, b: 0, g: 0, r: 0}})
    .resize(artworkSize, artworkSize, {
      background: {alpha: 0, b: 0, g: 0, r: 0},
      fit: 'contain',
      kernel: sharp.kernel.lanczos3,
    })
    .sharpen({sigma: getArtworkSharpenSigma(outputSize)})
    .png()
    .toBuffer();
}

function getArtworkSharpenSigma(outputSize: number) {
  if (outputSize <= 32) {
    return 0.6;
  }

  return outputSize >= 1024 ? 0.3 : 0.4;
}

function unpremultiplyChannel(value: number, alpha: number) {
  return alpha === 0 ? 0 : Math.min(255, Math.round(value * 255 / alpha));
}

async function validateIcon(definition: IconDefinition) {
  const iconPath = path.join(iconsDirectoryPath, definition.fileName);
  const metadata = await sharp(iconPath).metadata();

  assert.equal(metadata.format, 'png', `${definition.fileName} must be a PNG.`);
  assert.equal(metadata.width, definition.size, `${definition.fileName} has an unexpected width.`);
  assert.equal(metadata.height, definition.size, `${definition.fileName} has an unexpected height.`);

  if (definition.kind === 'transparent') {
    await validateTransparentArtwork(iconPath);
    return;
  }

  const alpha = await readAlphaChannel(iconPath);
  assert.ok(alpha.every((value) => value === 255), `${definition.fileName} must be fully opaque.`);
}

async function validateTransparentArtwork(filePath: string) {
  const {data, info} = await sharp(filePath)
    .ensureAlpha()
    .raw()
    .toBuffer({resolveWithObject: true});
  let hasOpaquePixel = false;
  let hasTransparentPixel = false;
  let greenFringePixels = 0;

  for (let offset = 0; offset < data.length; offset += info.channels) {
    const red = data[offset];
    const green = data[offset + 1];
    const blue = data[offset + 2];
    const alpha = data[offset + 3];

    hasOpaquePixel ||= alpha === 255;
    hasTransparentPixel ||= alpha === 0;

    if (alpha > 0 && alpha < 255 && green > red + 16 && green > blue + 16) {
      greenFringePixels += 1;
    }
  }

  assert.ok(hasOpaquePixel, `${path.basename(filePath)} must contain visible artwork.`);
  assert.ok(hasTransparentPixel, `${path.basename(filePath)} must contain transparent pixels.`);
  assert.equal(greenFringePixels, 0, `${path.basename(filePath)} contains a visible green fringe.`);

  const cornerAlphaIndexes = [
    3,
    (info.width - 1) * info.channels + 3,
    (info.height - 1) * info.width * info.channels + 3,
    (info.height * info.width - 1) * info.channels + 3,
  ];

  for (const alphaIndex of cornerAlphaIndexes) {
    assert.equal(data[alphaIndex], 0, `${path.basename(filePath)} must have transparent corners.`);
  }
}

async function readAlphaChannel(filePath: string) {
  const {data, info} = await sharp(filePath)
    .ensureAlpha()
    .raw()
    .toBuffer({resolveWithObject: true});
  const alpha = new Uint8Array(info.width * info.height);

  for (let sourceOffset = 3, targetOffset = 0; sourceOffset < data.length; sourceOffset += info.channels) {
    alpha[targetOffset] = data[sourceOffset];
    targetOffset += 1;
  }

  return alpha;
}
