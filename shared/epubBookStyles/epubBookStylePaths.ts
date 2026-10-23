// Minimal EPUB path resolution shared by the server and browser stylesheet builders.
export function isExternalBookStyleHref(value: string) {
  return /^(?:[a-z][a-z\d+.-]*:|\/)/i.test(value.trim());
}

// Resolves an href against the file that references it. Returns null for paths that would
// leave the archive root.
export function resolveBookStyleHref(baseFilePath: string, href: string): string | null {
  const path = safeDecodeUri(href.replace(/[?#].*$/, ''));
  const baseDirectory = baseFilePath.includes('/') ? baseFilePath.slice(0, baseFilePath.lastIndexOf('/')) : '';
  const segments: string[] = [];

  for (const segment of `${baseDirectory}/${path}`.replace(/\\/g, '/').split('/')) {
    if (!segment || segment === '.') {
      continue;
    }

    if (segment === '..') {
      if (segments.length === 0) {
        return null;
      }

      segments.pop();
      continue;
    }

    segments.push(segment);
  }

  return segments.join('/');
}

function safeDecodeUri(value: string) {
  try {
    return decodeURI(value);
  } catch {
    return value;
  }
}
