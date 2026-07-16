import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import {gzipSync} from 'node:zlib';

import {
  clientPerformanceBudgets,
  evaluateClientPerformanceBudget,
  formatClientAssetSize,
  type ClientAssetKind,
  type ClientAssetSizes,
} from '../src/app/performance/clientPerformanceBudget';

const assetsDirectory = path.resolve(process.cwd(), 'dist/assets');
const assetSizes = await collectClientAssetSizes(assetsDirectory);
const violations = evaluateClientPerformanceBudget(assetSizes);

for (const assetKind of ['javascript', 'stylesheet'] as const) {
  const sizes = assetSizes[assetKind];
  const budget = clientPerformanceBudgets[assetKind];
  console.log(
    `${assetKind}: ${formatClientAssetSize(sizes.rawBytes)} raw`
    + ` / ${formatClientAssetSize(budget.rawBytes)} budget,`
    + ` ${formatClientAssetSize(sizes.gzipBytes)} gzip`
    + ` / ${formatClientAssetSize(budget.gzipBytes)} budget`,
  );
}

if (violations.length > 0) {
  for (const violation of violations) {
    console.error(
      `${violation.assetKind} ${violation.metric} exceeds its performance budget:`
      + ` ${formatClientAssetSize(violation.actualBytes)} >`
      + ` ${formatClientAssetSize(violation.limitBytes)}`,
    );
  }

  process.exitCode = 1;
}

async function collectClientAssetSizes(
  directory: string,
): Promise<ClientAssetSizes> {
  const sizes: ClientAssetSizes = {
    javascript: {gzipBytes: 0, rawBytes: 0},
    stylesheet: {gzipBytes: 0, rawBytes: 0},
  };
  const fileNames = await readdir(directory);

  for (const fileName of fileNames) {
    const assetKind = toClientAssetKind(fileName);

    if (!assetKind) {
      continue;
    }

    const content = await readFile(path.join(directory, fileName));
    sizes[assetKind].rawBytes += content.byteLength;
    sizes[assetKind].gzipBytes += gzipSync(content).byteLength;
  }

  return sizes;
}

function toClientAssetKind(fileName: string): ClientAssetKind | null {
  if (fileName.endsWith('.js')) {
    return 'javascript';
  }

  if (fileName.endsWith('.css')) {
    return 'stylesheet';
  }

  return null;
}
