import {execFile} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {promisify} from 'node:util';

import sevenBin from '7zip-bin';

import {isPathWithinDirectory} from '../../pathUtils.js';
import {compareNaturalText} from '../../sortUtils.js';
import {isMangaImagePath, type MangaPageEntry, type MangaVolumeSource} from '../mangaSourceTypes.js';

const execFileAsync = promisify(execFile);
const maxSinglePageBufferBytes = 64 * 1024 * 1024;
const maxListOutputBytes = 16 * 1024 * 1024;

interface SevenZipEntryInfo {
  isDirectory: boolean;
  path: string;
}

interface PendingBatchRequest {
  entryPath: string;
  reject: (error: unknown) => void;
  resolve: (buffer: Buffer) => void;
}

let resolvedSevenZipBinaryPromise: Promise<string> | null = null;

export async function openSevenZipMangaSource(filePath: string): Promise<MangaVolumeSource> {
  const binaryPath = await resolveSevenZipBinary();
  const {entries} = await listSevenZipEntries(binaryPath, filePath);
  const imageEntries = entries
    .filter((entry) => !entry.isDirectory && isMangaImagePath(entry.path))
    .sort((left, right) => compareNaturalText(left.path, right.path));

  if (imageEntries.length === 0) {
    throw new Error('Manga archive does not contain readable image pages.');
  }

  let pendingBatch: PendingBatchRequest[] = [];
  let batchScheduled = false;

  const scheduleRead = (entryPath: string) => new Promise<Buffer>((resolve, reject) => {
    pendingBatch.push({entryPath, reject, resolve});

    if (batchScheduled) {
      return;
    }

    batchScheduled = true;
    queueMicrotask(() => {
      const batch = pendingBatch;
      pendingBatch = [];
      batchScheduled = false;
      void executeBatchRead(binaryPath, filePath, batch);
    });
  });

  const pages: MangaPageEntry[] = imageEntries.map((entry) => ({
    extension: path.posix.extname(entry.path.replace(/\\/g, '/')).toLowerCase(),
    name: entry.path,
    readBuffer: () => scheduleRead(entry.path),
  }));

  return {pages};
}

export async function resolveSevenZipBinary(): Promise<string> {
  if (resolvedSevenZipBinaryPromise === null) {
    resolvedSevenZipBinaryPromise = ensureSevenZipBinaryExecutable(sevenBin.path7za);
  }

  return resolvedSevenZipBinaryPromise;
}

async function ensureSevenZipBinaryExecutable(binaryPath: string) {
  if (process.platform !== 'win32') {
    try {
      await fs.promises.access(binaryPath, fs.constants.X_OK);
    } catch {
      await fs.promises.chmod(binaryPath, 0o755);
    }
  }

  return binaryPath;
}

async function listSevenZipEntries(binaryPath: string, filePath: string) {
  const {stdout} = await execFileAsync(binaryPath, ['l', '-slt', '--', filePath], {
    encoding: 'utf8',
    maxBuffer: maxListOutputBytes,
  });

  return parseSevenZipListOutput(stdout);
}

export function parseSevenZipListOutput(output: string) {
  const normalizedOutput = output.replace(/\r\n/g, '\n');
  const separatorIndex = normalizedOutput.indexOf('\n----------\n');
  const entriesSection = separatorIndex >= 0
    ? normalizedOutput.slice(separatorIndex + '\n----------\n'.length)
    : normalizedOutput;
  const headerSection = separatorIndex >= 0 ? normalizedOutput.slice(0, separatorIndex) : '';
  const isSolid = /^Solid\s*=\s*\+/m.test(headerSection);
  const blocks = entriesSection.split(/\n\s*\n/);
  const entries: SevenZipEntryInfo[] = [];

  for (const block of blocks) {
    const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);

    if (lines.length === 0) {
      continue;
    }

    let entryPath = '';
    let isDirectory = false;

    for (const line of lines) {
      const separator = line.indexOf(' = ');

      if (separator <= 0) {
        continue;
      }

      const key = line.slice(0, separator).trim();
      const value = line.slice(separator + 3);

      if (key === 'Path') {
        entryPath = value;
      } else if (key === 'Folder' && value.trim() === '+') {
        isDirectory = true;
      } else if (key === 'Attributes' && value.trim().startsWith('D')) {
        isDirectory = true;
      }
    }

    if (entryPath) {
      entries.push({isDirectory, path: entryPath});
    }
  }

  return {entries, isSolid};
}

async function executeBatchRead(
  binaryPath: string,
  filePath: string,
  batch: PendingBatchRequest[],
) {
  if (batch.length === 1) {
    const [request] = batch;

    try {
      const buffer = await extractSingleEntry(binaryPath, filePath, request.entryPath);
      request.resolve(buffer);
    } catch (error) {
      request.reject(error);
    }

    return;
  }

  const tempDirectoryPath = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'koyomi-7z-'));

  try {
    await execFileAsync(binaryPath, ['x', '-y', '-bd', `-o${tempDirectoryPath}`, '--', filePath], {
      encoding: 'utf8',
      maxBuffer: maxListOutputBytes,
    });

    await Promise.all(batch.map(async (request) => {
      try {
        const relativePath = request.entryPath.replace(/\\/g, '/');
        const resolvedEntryPath = path.resolve(tempDirectoryPath, relativePath);

        if (!isPathWithinDirectory(tempDirectoryPath, resolvedEntryPath)) {
          throw new Error(`Unsafe 7z entry path: ${request.entryPath}`);
        }

        request.resolve(await fs.promises.readFile(resolvedEntryPath));
      } catch (error) {
        request.reject(error);
      }
    }));
  } catch (error) {
    for (const request of batch) {
      request.reject(error);
    }
  } finally {
    await fs.promises.rm(tempDirectoryPath, {force: true, recursive: true});
  }
}

async function extractSingleEntry(binaryPath: string, filePath: string, entryPath: string) {
  const {stdout} = await execFileAsync(
    binaryPath,
    ['e', '-so', '-y', '-bd', '--', filePath, entryPath],
    {
      encoding: 'buffer',
      maxBuffer: maxSinglePageBufferBytes,
    },
  );

  if (!stdout || stdout.length === 0) {
    throw new Error(`Manga 7z page not found: ${entryPath}`);
  }

  return stdout;
}
