import {companionFileName} from '../../../shared/library/companionUpload.js';
import type {BookCompanion, ChapterStart, CompanionFields, CompanionVolume} from '../../metadata/companionTypes.js';
import type {KoyomiPlugin} from '../pluginContracts.js';

export const localMetadataPlugin: KoyomiPlugin = {
  id: 'local-metadata',
  builtIn: true,
  locked: true,
  category: 'file',
  capabilities: ['local-metadata'],
  description: 'Reads local metadata, series and chapter links from companion files.',
  name: 'Local metadata',
  localMetadata: {suffix: companionFileName, parse: parseCompanion},
};

function invalid(): never {
  throw new Error('Invalid metadata companion.');
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid();
  return value as Record<string, unknown>;
}

function text(value: unknown) {
  if (typeof value !== 'string' || !value.trim() || value.includes('\0')) invalid();
  return value.trim();
}

function positive(value: unknown) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) invalid();
  return value;
}

function start(value: unknown): ChapterStart {
  const item = record(value);
  if (['page', 'line', 'href', 'spine'].filter((key) => key in item).length !== 1) invalid();
  if ('page' in item) {
    const side = item.side;
    if (side !== undefined && side !== 'left' && side !== 'right') invalid();
    return {page: positive(item.page), side: side === 'left' || side === 'right' ? side : undefined};
  }
  if ('line' in item) return {line: positive(item.line)};
  if ('spine' in item) return {spine: positive(item.spine), paragraph: positive(item.paragraph)};
  const href = text(item.href);
  if (/^(?:\/|[a-z]+:)|\\|(?:^|\/)\.\.(?:\/|$)/i.test(href)) invalid();
  return {href};
}

function volume(item: Record<string, unknown>): CompanionVolume {
  const result: CompanionVolume = {};
  if ('title' in item) result.title = text(item.title);
  if ('position' in item) {
    if (typeof item.position !== 'number' || !Number.isFinite(item.position) || item.position < 0) invalid();
    result.position = item.position;
  }
  if ('chapters' in item) {
    if (!Array.isArray(item.chapters)) invalid();
    result.chapters = item.chapters.map((value) => {
      const chapter = record(value);
      return {title: text(chapter.title), start: start(chapter.start)};
    });
  }
  return result;
}

function parseCompanion(value: unknown): BookCompanion {
  const data = record(value);
  if (data.version !== 1) invalid();
  const result: BookCompanion = volume(data);
  if ('metadata' in data) {
    const fields = record(data.metadata);
    const metadata: CompanionFields = {};
    for (const key of ['title', 'author', 'publisher', 'language', 'isbn', 'publishedAt', 'description'] as const) {
      if (key in fields) metadata[key] = text(fields[key]);
    }
    if ('subjects' in fields) {
      if (!Array.isArray(fields.subjects)) invalid();
      metadata.subjects = fields.subjects.map(text);
    }
    result.metadata = metadata;
  }
  if ('series' in data) {
    const {key, name, position} = record(data.series);
    if (position !== undefined && (typeof position !== 'number' || !Number.isFinite(position))) invalid();
    result.series = {key: text(key), name: text(name), position: typeof position === 'number' ? position : undefined};
  }
  if ('volumes' in data) {
    if (!Array.isArray(data.volumes) || result.chapters) invalid();
    const names = new Set<string>();
    result.volumes = data.volumes.map((value) => {
      const entry = record(value);
      const file = text(entry.file);
      if (/[/\\]/.test(file) || file === '.' || file === '..' || names.has(file)) invalid();
      names.add(file);
      return {file, ...volume(entry)};
    });
  }
  return result;
}
