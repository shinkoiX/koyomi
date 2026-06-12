export function joinUploadTargetPath(targetPath: string, sourcePath: string) {
  const normalizedTargetPath = normalizeUploadPath(targetPath);
  const normalizedSourcePath = normalizeUploadPath(sourcePath);

  return normalizedTargetPath ? `${normalizedTargetPath}/${normalizedSourcePath}` : normalizedSourcePath;
}

export function normalizeNewUploadCollectionName(value: string):
  | {success: true; collectionName: string}
  | {success: false} {
  const collectionName = value.trim();

  if (
    !collectionName ||
    collectionName.includes('\0') ||
    collectionName.includes('/') ||
    collectionName.includes('\\') ||
    collectionName === '.' ||
    collectionName === '..'
  ) {
    return {success: false};
  }

  return {success: true, collectionName};
}

function normalizeUploadPath(value: string) {
  return value.trim().replace(/\\/g, '/').replace(/\/+/g, '/').replace(/^\/|\/$/g, '');
}
