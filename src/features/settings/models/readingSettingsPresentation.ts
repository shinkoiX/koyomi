import {messages} from '@/i18n';

export function getReaderFontFamilyLabel(fontFamily: string) {
  if (fontFamily === 'sans') {
    return messages.reader.fontOptions[1] ?? fontFamily;
  }

  if (fontFamily === 'mono') {
    return messages.reader.fontOptions[2] ?? fontFamily;
  }

  return messages.reader.fontOptions[0] ?? fontFamily;
}

export function getReaderBackgroundClassName(backgroundColor: string) {
  if (backgroundColor === 'warm') {
    return 'border-border-subtle bg-surface-reader-warm';
  }

  if (backgroundColor === 'dark') {
    return 'border-fg-primary bg-surface-reader-dark';
  }

  return 'border-border-subtle bg-surface-reader';
}

export function getReaderTextColorClassName(textColor: string) {
  if (textColor === 'secondary') {
    return 'bg-fg-secondary';
  }

  if (textColor === 'tertiary') {
    return 'bg-fg-tertiary';
  }

  if (textColor === 'white') {
    return 'border border-border-subtle bg-surface';
  }

  return 'bg-fg-primary';
}

export function getMangaBackgroundClassName(backgroundColor: string) {
  if (backgroundColor === 'gray') {
    return 'border-border-subtle bg-surface-manga-gray';
  }

  if (backgroundColor === 'black') {
    return 'border-fg-primary bg-surface-manga-black';
  }

  return 'border-border-subtle bg-surface-manga-white';
}

export function canConfigureDoublePageCover(pageLayoutMode: string) {
  return pageLayoutMode === 'adaptive' || pageLayoutMode === 'double';
}
