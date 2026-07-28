export function normalizeEpubPath(value: string) {
  const segments: string[] = [];

  for (const segment of value.replace(/\\/g, '/').replace(/^\/+/, '').split('/')) {
    if (!segment || segment === '.') {
      continue;
    }

    if (segment === '..') {
      if (segments.length === 0) {
        throw new Error(`Unsafe EPUB path: ${value}`);
      }

      segments.pop();
      continue;
    }

    segments.push(segment);
  }

  return segments.join('/');
}

export function resolveEpubHref(baseFilePath: string, href: string) {
  const decodedHref = safeDecodeUri(stripHrefQueryAndFragment(href));

  if (!decodedHref) {
    return normalizeEpubPath(baseFilePath);
  }

  const baseDirectory = getEpubDirectoryPath(baseFilePath);
  return normalizeEpubPath(baseDirectory ? `${baseDirectory}/${decodedHref}` : decodedHref);
}

export function getEpubDirectoryPath(filePath: string) {
  const normalizedPath = normalizeEpubPath(filePath);
  const separatorIndex = normalizedPath.lastIndexOf('/');
  return separatorIndex < 0 ? '' : normalizedPath.slice(0, separatorIndex);
}

export function splitEpubHref(href: string) {
  const decodedHref = safeDecodeUri(href);
  const [path = '', ...fragmentParts] = decodedHref.split('#');

  return {
    fragment: safeDecodeUriComponent(fragmentParts.join('#')),
    path: path.replace(/\?.*$/, ''),
  };
}

export function isExternalEpubHref(value: string) {
  return /^(?:[a-z][a-z\d+.-]*:|\/)/i.test(value.trim());
}

function stripHrefQueryAndFragment(value: string) {
  return value.replace(/[?#].*$/, '');
}

function safeDecodeUri(value: string) {
  try {
    return decodeURI(value);
  } catch {
    return value;
  }
}

function safeDecodeUriComponent(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
