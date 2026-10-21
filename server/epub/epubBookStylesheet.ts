import type JSZip from 'jszip';

import {buildEpubBookStylesheet as buildBookStylesheet} from '../../shared/epubBookStyles/epubBookStylesheet.js';

export async function buildEpubBookStylesheet(input: {
  documents: Array<{markup: string; path: string}>;
  resolveResourceUrl: (resourcePath: string) => string;
  zip: JSZip;
}) {
  return buildBookStylesheet({
    documents: input.documents,
    readStylesheet: async (path) => input.zip.file(path)?.async('text') ?? null,
    resolveResourceUrl: (path) => input.zip.file(path) ? input.resolveResourceUrl(path) : null,
  });
}
