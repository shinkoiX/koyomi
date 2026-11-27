import fs from 'node:fs';
import path from 'node:path';

import {
  initKf8File,
  initMobiFile,
  type Kf8,
  type Mobi,
} from '@lingo-reader/mobi-parser';

import {ReaderBookUnavailableError} from '../../readerErrors.js';

export type LoadedMobiParser =
  | {kind: 'kf8'; parser: Kf8}
  | {kind: 'mobi'; parser: Mobi};

export interface MobiHeaderExtras {
  coverBuffer: Buffer | null;
  isbn: string;
}

export async function readMobiHeaderExtras(filePath: string): Promise<MobiHeaderExtras> {
  const buffer = await fs.promises.readFile(filePath);

  if (buffer.length < 86) {
    return {coverBuffer: null, isbn: ''};
  }

  const recordCount = buffer.readUInt16BE(76);

  if (recordCount < 1 || 78 + recordCount * 8 > buffer.length) {
    return {coverBuffer: null, isbn: ''};
  }

  const recordOffsets: number[] = [];

  for (let index = 0; index < recordCount; index += 1) {
    recordOffsets.push(buffer.readUInt32BE(78 + index * 8));
  }

  const getRecordBuffer = (index: number) => {
    const start = recordOffsets[index];

    if (start === undefined || start >= buffer.length) {
      return null;
    }

    const end = index + 1 < recordOffsets.length ? recordOffsets[index + 1] : buffer.length;
    return end > start && end <= buffer.length ? buffer.subarray(start, end) : null;
  };

  const record0 = getRecordBuffer(0);

  if (!record0 || record0.length < 132 || record0.subarray(16, 20).toString('ascii') !== 'MOBI') {
    return {coverBuffer: null, isbn: ''};
  }

  const mobiHeaderLength = record0.readUInt32BE(20);
  const firstImageIndex = record0.readUInt32BE(108);
  const exthFlags = record0.readUInt32BE(128);
  let isbn = '';
  let coverOffset: number | null = null;
  let thumbnailOffset: number | null = null;

  if ((exthFlags & 0x40) !== 0) {
    const exthStart = 16 + mobiHeaderLength;

    if (exthStart + 12 <= record0.length && record0.subarray(exthStart, exthStart + 4).toString('ascii') === 'EXTH') {
      const exthCount = record0.readUInt32BE(exthStart + 8);
      let cursor = exthStart + 12;

      for (let index = 0; index < exthCount && cursor + 8 <= record0.length; index += 1) {
        const recordType = record0.readUInt32BE(cursor);
        const recordLength = record0.readUInt32BE(cursor + 4);

        if (recordLength < 8 || cursor + recordLength > record0.length) {
          break;
        }

        const payload = record0.subarray(cursor + 8, cursor + recordLength);

        if (recordType === 104 && !isbn) {
          isbn = payload.toString('utf8').trim();
        } else if (recordType === 201 && payload.length >= 4) {
          const offsetValue = payload.readUInt32BE(0);
          if (offsetValue < 0xffffffff) {
            coverOffset = offsetValue;
          }
        } else if (recordType === 202 && payload.length >= 4) {
          const offsetValue = payload.readUInt32BE(0);
          if (offsetValue < 0xffffffff) {
            thumbnailOffset = offsetValue;
          }
        }

        cursor += recordLength;
      }
    }
  }

  const resolvedCoverOffset = coverOffset ?? thumbnailOffset;
  const coverBuffer = resolvedCoverOffset !== null && firstImageIndex < 0xffffffff
    ? getRecordBuffer(firstImageIndex + resolvedCoverOffset)
    : null;

  return {
    coverBuffer: coverBuffer && coverBuffer.length > 0 ? Buffer.from(coverBuffer) : null,
    isbn,
  };
}

export async function openMobiOrKf8File(
  filePath: string,
  resourceSaveDir: string,
): Promise<LoadedMobiParser> {
  await fs.promises.mkdir(resourceSaveDir, {recursive: true});

  const fileBuffer = await fs.promises.readFile(filePath);
  assertNotDrmEncrypted(fileBuffer);

  const extension = path.extname(filePath).toLowerCase();

  if (extension === '.azw3') {
    try {
      return {
        kind: 'kf8',
        parser: await initKf8File(filePath, resourceSaveDir),
      };
    } catch (kf8Error) {
      try {
        return {
          kind: 'mobi',
          parser: await initMobiFile(filePath, resourceSaveDir),
        };
      } catch {
        throw toReadableMobiError(kf8Error);
      }
    }
  }

  try {
    return {
      kind: 'kf8',
      parser: await initKf8File(filePath, resourceSaveDir),
    };
  } catch {
    try {
      return {
        kind: 'mobi',
        parser: await initMobiFile(filePath, resourceSaveDir),
      };
    } catch (mobiError) {
      throw toReadableMobiError(mobiError);
    }
  }
}

function assertNotDrmEncrypted(buffer: Buffer) {
  // PalmDB header has record count at offset 76 (uint16) and first record offset at offset 78 (uint32).
  if (buffer.length < 86) {
    return;
  }

  const recordCount = buffer.readUInt16BE(76);

  if (recordCount < 1) {
    return;
  }

  const firstRecordOffset = buffer.readUInt32BE(78);

  if (firstRecordOffset + 14 > buffer.length) {
    return;
  }

  const encryptionType = buffer.readUInt16BE(firstRecordOffset + 12);

  if (encryptionType !== 0) {
    throw new ReaderBookUnavailableError('This MOBI/AZW3 file is DRM-encrypted and cannot be opened.');
  }
}

function toReadableMobiError(error: unknown) {
  if (error instanceof ReaderBookUnavailableError) {
    return error;
  }

  const detail = error instanceof Error && error.message ? ` (${error.message})` : '';
  return new ReaderBookUnavailableError(`Failed to parse MOBI/AZW3 book${detail}.`);
}
