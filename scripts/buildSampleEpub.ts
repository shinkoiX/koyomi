import {readdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

import JSZip from 'jszip';

// Packs samples/book-styles into samples/book-styles.epub. The mimetype entry must come
// first and stay uncompressed for readers to recognize the archive as an EPUB.
const projectRoot = path.resolve(import.meta.dirname, '..');
const sourceDirectory = path.join(projectRoot, 'samples', 'book-styles');
const outputPath = path.join(projectRoot, 'samples', 'book-styles.epub');

async function listFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, {withFileTypes: true});
  const nested = await Promise.all(entries.map((entry) => {
    const entryPath = path.join(directory, entry.name);
    return entry.isDirectory() ? listFiles(entryPath) : Promise.resolve([entryPath]);
  }));
  return nested.flat();
}

async function buildSampleEpub() {
  const zip = new JSZip();
  zip.file('mimetype', await readFile(path.join(sourceDirectory, 'mimetype')), {compression: 'STORE'});

  const files = (await listFiles(sourceDirectory))
    .map((filePath) => path.relative(sourceDirectory, filePath).split(path.sep).join('/'))
    .filter((relativePath) => relativePath !== 'mimetype' && !relativePath.endsWith('.DS_Store'))
    .sort();

  for (const relativePath of files) {
    zip.file(relativePath, await readFile(path.join(sourceDirectory, relativePath)), {compression: 'DEFLATE'});
  }

  const content = await zip.generateAsync({mimeType: 'application/epub+zip', type: 'nodebuffer'});
  await writeFile(outputPath, content);
  console.log(`Wrote ${path.relative(projectRoot, outputPath)} (${files.length + 1} files, ${content.length} bytes)`);
}

await buildSampleEpub();
