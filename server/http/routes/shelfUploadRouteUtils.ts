export function parseUploadChunkIndex(value: string) {
  const chunkIndex = Number(value);

  return Number.isSafeInteger(chunkIndex) && chunkIndex >= 0 ? chunkIndex : null;
}

export function getExpectedUploadSize(contentLength: string | undefined) {
  const size = Number(contentLength);

  return Number.isSafeInteger(size) && size >= 0 ? size : undefined;
}
