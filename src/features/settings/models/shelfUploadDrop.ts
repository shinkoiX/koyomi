import {messages} from '@/i18n';

import {getUploadSourcePath, type UploadCandidate} from './shelfUpload';

export function toFiles(fileList: FileList | null) {
  return fileList ? (Array.from(fileList) as File[]) : [];
}

export async function collectCollectionCandidates(
  items: DataTransferItem[],
  fileList: FileList,
): Promise<{success: true; items: UploadCandidate[]} | {success: false; error: string}> {
  const entries = items
    .map((item) => item.webkitGetAsEntry?.() ?? null)
    .filter((entry): entry is FileSystemEntry => entry !== null);

  if (entries.length > 0) {
    const nestedFiles = await Promise.all(entries.map((entry) => readDroppedEntry(entry, '')));

    return {
      success: true,
      items: nestedFiles.flat().sort((left, right) => left.sourcePath.localeCompare(right.sourcePath)),
    };
  }

  const fallbackFiles = toFiles(fileList).map((file) => ({
    file,
    sourcePath: getUploadSourcePath(file),
  }));

  if (fallbackFiles.some((item) => item.file.webkitRelativePath)) {
    return {success: true, items: fallbackFiles};
  }

  return {success: false, error: messages.settings.shelfUpload.unsupportedCollectionDrop};
}

async function readDroppedEntry(
  entry: FileSystemEntry,
  parentPath: string,
): Promise<UploadCandidate[]> {
  if (entry.isFile) {
    const file = await readDroppedFile(entry as FileSystemFileEntry);

    return [{file, sourcePath: joinUploadPath(parentPath, file.name)}];
  }

  if (entry.isDirectory) {
    const nextParentPath = joinUploadPath(parentPath, entry.name);
    const childEntries = await readDroppedDirectoryEntries(entry as FileSystemDirectoryEntry);
    const nestedFiles = await Promise.all(
      childEntries.map((childEntry) => readDroppedEntry(childEntry, nextParentPath)),
    );

    return nestedFiles.flat();
  }

  return [];
}

function readDroppedFile(entry: FileSystemFileEntry) {
  return new Promise<File>((resolve, reject) => {
    entry.file(resolve, reject);
  });
}

async function readDroppedDirectoryEntries(entry: FileSystemDirectoryEntry) {
  const reader = entry.createReader();
  const entries: FileSystemEntry[] = [];

  while (true) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => {
      reader.readEntries(resolve, reject);
    });

    if (batch.length === 0) {
      return entries;
    }

    entries.push(...batch);
  }
}

function joinUploadPath(parentPath: string, entryName: string) {
  return parentPath ? `${parentPath}/${entryName}` : entryName;
}
