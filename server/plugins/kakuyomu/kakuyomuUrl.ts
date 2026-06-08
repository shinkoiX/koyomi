export interface KakuyomuWorkReference {
  externalId: string;
  externalUrl: string;
}

const kakuyomuHost = 'kakuyomu.jp';
const kakuyomuWorkPathPattern = /^\/works\/(\d+)(?:\/episodes\/\d+)?\/?$/;

export function parseKakuyomuWorkUrl(value: string): KakuyomuWorkReference | null {
  let url: URL;

  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return null;
  }

  if (url.hostname !== kakuyomuHost && url.hostname !== `www.${kakuyomuHost}`) {
    return null;
  }

  const match = url.pathname.match(kakuyomuWorkPathPattern);

  if (!match) {
    return null;
  }

  return {
    externalId: match[1],
    externalUrl: `https://${kakuyomuHost}/works/${match[1]}`,
  };
}
