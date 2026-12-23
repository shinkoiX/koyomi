import type {VolumeInfo} from '../../shared/library/bookNavigation.js';
import {compareNaturalText} from '../sortUtils.js';

export function cleanVolumeTitle(value: string) {
  return value.normalize('NFKC')
    .replace(/^(?:(?:\[[^\]]+\]|【[^】]+】)\s*)+/u, '')
    .replace(/\s+\((?!\d+(?:\.\d+)?\))[^()]*\)\s*$/u, '')
    .replace(/\s*--\s.*$/u, '')
    .replace(/\s+/gu, ' ').trim();
}

export function titleIdentity(value: string) {
  return value.replace(/[\s\p{P}\p{S}]/gu, '').toLowerCase();
}

function stripSeparator(value: string) {
  return value.replace(/^[\s:._—–-]+|[\s:._—–-]+$/gu, '');
}

// Prefer an explicit volume marker over digits belonging to the series name.
export function parseVolumeTitle(value: string) {
  const text = cleanVolumeTitle(value);
  const explicit = /(?:\bvol(?:ume)?\.?\s*|\bbook\s+|#\s*)(\d+(?:\.\d+)?)\s*[巻卷冊册部]?|(?:第\s*)?(\d+(?:\.\d+)?)\s*[巻卷冊册]/iu.exec(text);
  const digits = explicit ?? /(?:^|[\s~〜]|(?<=\p{L})|\()(\d+(?:\.\d+)?)(?=$|[\s部()~〜:【])/u.exec(text);
  if (digits) {
    const base = stripSeparator(text.slice(0, digits.index));
    if (/#EX$/iu.test(base)) return;
    const tail = text.slice(digits.index + digits[0].length);
    const subtitle = stripSeparator(tail.replace(/^\)/u, ''));
    return {base, number: Number(digits[1] ?? digits[2]), subtitle, explicit: Boolean(explicit)};
  }
  const roman = /\s+(X{0,3}(?:IX|IV|V?I{0,3}))(?=\s|$)/u.exec(text);
  if (!roman?.[1]) return;
  const units = [...roman[1]].map((letter) => letter === 'X' ? 10 : letter === 'V' ? 5 : 1);
  const number = units.reduce((sum, n, i) => sum + (n < units[i + 1] ? -n : n), 0);
  return {base: text.replace(roman[0], '').trim(), number, subtitle: '', explicit: false};
}

export function volumeInfo(input: {
  title: string;
  seriesName?: string | null;
  position?: number | null;
  fileTitle?: string;
}): VolumeInfo | undefined {
  const parsed = parseVolumeTitle(input.title);
  const file = input.fileTitle && input.fileTitle !== input.title ? parseVolumeTitle(input.fileTitle) : undefined;
  const name = input.seriesName ? cleanVolumeTitle(input.seriesName) : '';
  const text = cleanVolumeTitle(input.title);
  const number = input.position ?? (parsed?.explicit || name || input.fileTitle ? parsed?.number : undefined)
    ?? file?.number;
  const quoted = /^["“「『](.+?)["”」』]と?\s*(.+)$/u.exec(text);
  const remainder = name && text.startsWith(name)
    ? stripSeparator(text.slice(name.length))
    : quoted && name === quoted[1] ? quoted[2] : text;
  if (number == null) {
    return remainder && remainder !== text ? {subtitle: remainder} : undefined;
  }

  const base = parsed?.base || name;
  const subtitle = parsed ? parsed.subtitle : remainder;
  const repeatedNumber = /^\((\d+(?:\.\d+)?)\)$/u.exec(subtitle);
  const specific = subtitle && !/^[~〜【]/u.test(subtitle)
    && titleIdentity(subtitle) !== titleIdentity(base)
    && (!repeatedNumber || Number(repeatedNumber[1]) !== number);
  return {
    number,
    ...(base || subtitle ? {title: base || subtitle} : {}),
    ...(specific ? {subtitle} : {}),
  };
}

export function compareVolumeTitles(
  a: {title: string; volume?: VolumeInfo},
  b: {title: string; volume?: VolumeInfo},
) {
  const aTitle = a.volume?.title ?? a.title;
  const bTitle = b.volume?.title ?? b.title;
  return compareNaturalText(aTitle, bTitle) ||
    (a.volume?.number ?? Infinity) - (b.volume?.number ?? Infinity) ||
    compareNaturalText(a.title, b.title);
}
