export const maximumTemporaryEpubBatchCount = 49;

export function selectTemporaryEpubFiles(
  files: Iterable<File>,
) {
  const epubFiles = Array.from(files).filter((file) =>
    file.name.toLowerCase().endsWith('.epub'));

  if (epubFiles.length === 0) {
    throw new Error('No EPUB files found.');
  }

  if (epubFiles.length > maximumTemporaryEpubBatchCount) {
    throw new Error(`You can open up to ${maximumTemporaryEpubBatchCount} EPUBs at once.`);
  }

  return epubFiles;
}
