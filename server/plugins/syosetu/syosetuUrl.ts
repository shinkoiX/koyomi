export interface SyosetuWorkReference {
  externalId: string;
  externalUrl: string;
}

const syosetuHost = 'ncode.syosetu.com';
const syosetuWorkPathPattern = /^\/([a-z]\d{4}[a-z]{2})(?:\/\d+)?\/?$/i;

export function parseSyosetuWorkUrl(value: string): SyosetuWorkReference | null {
  let url: URL;

  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return null;
  }

  if (url.hostname !== syosetuHost && url.hostname !== `www.${syosetuHost}`) {
    return null;
  }

  const match = url.pathname.match(syosetuWorkPathPattern);

  if (!match) {
    return null;
  }

  const ncode = match[1].toLowerCase();

  return {
    externalId: ncode,
    externalUrl: `https://${syosetuHost}/${ncode}/`,
  };
}
