import {createHash} from 'node:crypto';

interface BookContentRevisionPart {
  contentFingerprint: string;
  fileMtime: number;
  id: string;
}

export function createBookContentRevision(parts: BookContentRevisionPart[]) {
  const serializedParts = [...parts]
    .sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0)
    .map((part) => `${part.id}:${part.contentFingerprint}:${part.fileMtime}`)
    .join('|');

  return createHash('sha256').update(serializedParts).digest('hex');
}
