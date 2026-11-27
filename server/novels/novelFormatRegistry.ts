import path from 'node:path';

import {ReaderBookUnavailableError} from '../readerErrors.js';
import type {ScannedBookMetadata} from '../scanning/scannedBookMetadata.js';
import {epubNovelAdapter} from './adapters/epubNovelAdapter.js';
import {mobiNovelAdapter} from './adapters/mobiNovelAdapter.js';
import {txtNovelAdapter} from './adapters/txtNovelAdapter.js';
import type {NovelFormatAdapter, ScanNovelMetadataInput} from './novelFormatTypes.js';

const novelFormatAdapters: readonly NovelFormatAdapter[] = [
  epubNovelAdapter,
  txtNovelAdapter,
  mobiNovelAdapter,
];

const novelAdapterByExtension = new Map<string, NovelFormatAdapter>(
  novelFormatAdapters.flatMap((adapter) => adapter.extensions.map((extension) => [extension, adapter] as const)),
);

export function getNovelFormatAdapter(filePath: string): NovelFormatAdapter {
  const extension = path.extname(filePath).toLowerCase();
  const adapter = novelAdapterByExtension.get(extension);

  if (!adapter) {
    throw new ReaderBookUnavailableError(`Unsupported novel file format: ${extension || 'unknown'}.`);
  }

  return adapter;
}

export function scanNovelMetadata(input: ScanNovelMetadataInput): Promise<ScannedBookMetadata> {
  return getNovelFormatAdapter(input.filePath).scanMetadata(input);
}
