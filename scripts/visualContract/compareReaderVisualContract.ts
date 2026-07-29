import assert from 'node:assert/strict';
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';

import sharp from 'sharp';

interface VisualContract {
  comparison: Record<string, unknown>;
  scenarios: Array<{id: string}>;
  viewports: Array<{height: number; id: string; width: number}>;
}

interface PixelComparison {
  changedPixelRatio: number;
  meanChannelDifference: number;
  scenarioId: string;
  viewportId: string;
}

const repositoryDirectory = path.resolve(import.meta.dirname, '../..');
const visualOutputDirectory = path.join(repositoryDirectory, 'build/visual-contract');
const readerScenarioIds = new Set(['reader-overlay', 'manga-reader-overlay']);
const contract = JSON.parse(
  await readFile(
    path.join(repositoryDirectory, 'design/visual-test-contract.json'),
    'utf8',
  ),
) as VisualContract;
const scenarios = contract.scenarios.filter(({id}) => readerScenarioIds.has(id));
const comparisons: PixelComparison[] = [];

for (const scenario of scenarios) {
  for (const viewport of contract.viewports) {
    const fileName = `${viewport.id}.png`;
    const webPath = path.join(
      visualOutputDirectory,
      'web',
      scenario.id,
      fileName,
    );
    const androidPath = path.join(
      visualOutputDirectory,
      'android',
      scenario.id,
      fileName,
    );
    const [webImage, androidImage] = await Promise.all([
      readRgbPixels(webPath),
      readRgbPixels(androidPath),
    ]);

    assert.equal(webImage.info.width, viewport.width);
    assert.equal(webImage.info.height, viewport.height);
    assert.equal(androidImage.info.width, viewport.width);
    assert.equal(androidImage.info.height, viewport.height);

    const diffPixels = Buffer.alloc(webImage.data.length);
    let changedPixelCount = 0;
    let totalChannelDifference = 0;

    for (let offset = 0; offset < webImage.data.length; offset += 3) {
      const redDifference = Math.abs(
        webImage.data[offset]! - androidImage.data[offset]!,
      );
      const greenDifference = Math.abs(
        webImage.data[offset + 1]! - androidImage.data[offset + 1]!,
      );
      const blueDifference = Math.abs(
        webImage.data[offset + 2]! - androidImage.data[offset + 2]!,
      );
      const maximumDifference = Math.max(
        redDifference,
        greenDifference,
        blueDifference,
      );

      totalChannelDifference +=
        redDifference + greenDifference + blueDifference;
      if (maximumDifference > 12) {
        changedPixelCount += 1;
      }
      diffPixels[offset] = maximumDifference;
      diffPixels[offset + 1] = 0;
      diffPixels[offset + 2] = 0;
    }

    const diffDirectory = path.join(
      visualOutputDirectory,
      'diff',
      scenario.id,
    );
    const reviewDirectory = path.join(
      visualOutputDirectory,
      'review',
      scenario.id,
    );
    const pixelCount = viewport.width * viewport.height;

    await Promise.all([
      mkdir(diffDirectory, {recursive: true}),
      mkdir(reviewDirectory, {recursive: true}),
    ]);
    await sharp(diffPixels, {
      raw: {
        channels: 3,
        height: viewport.height,
        width: viewport.width,
      },
    })
      .png()
      .toFile(path.join(diffDirectory, fileName));
    await sharp({
      create: {
        background: '#111827',
        channels: 3,
        height: viewport.height,
        width: viewport.width * 2,
      },
    })
      .composite([
        {input: webPath, left: 0, top: 0},
        {input: androidPath, left: viewport.width, top: 0},
      ])
      .png()
      .toFile(path.join(reviewDirectory, fileName));
    comparisons.push({
      changedPixelRatio: changedPixelCount / pixelCount,
      meanChannelDifference:
        totalChannelDifference / (pixelCount * 3 * 255),
      scenarioId: scenario.id,
      viewportId: viewport.id,
    });
  }
}

await writeFile(
  path.join(visualOutputDirectory, 'comparison.json'),
  `${JSON.stringify({
    contract: contract.comparison,
    note: 'Pixel metrics are evidence for manual review, not an approval threshold.',
    results: comparisons,
  }, null, 2)}\n`,
);

console.log(`Compared ${comparisons.length} Android/Web reader screenshot pairs.`);

function readRgbPixels(filePath: string) {
  return sharp(filePath)
    .flatten({background: '#ffffff'})
    .removeAlpha()
    .raw()
    .toBuffer({resolveWithObject: true});
}
