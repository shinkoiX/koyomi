export const aiIsbnConfidenceThreshold = 0.85;

export function normalizeAiIsbn(value: string) {
  return value.replace(/[^0-9Xx]/g, '').toUpperCase();
}

export function isValidAiIsbn(value: string) {
  const isbn = normalizeAiIsbn(value);

  if (isbn.length === 10) {
    return isValidIsbn10(isbn);
  }

  if (isbn.length === 13) {
    return isValidIsbn13(isbn);
  }

  return false;
}

export function normalizeAiIsbnResult(result: {confidence: number; isbn: string} | null) {
  if (!result) {
    return null;
  }

  const isbn = normalizeAiIsbn(result.isbn);

  if (!isValidAiIsbn(isbn) || result.confidence < aiIsbnConfidenceThreshold || result.confidence > 1) {
    return null;
  }

  return {
    confidence: result.confidence,
    isbn,
  };
}

export function extractAiIsbnVolume(value: string) {
  const normalizedValue = value.normalize('NFKC');
  const explicitMatch = normalizedValue.match(
    /(?:^|[\s.．:：#＃(（\[])(?:vol(?:ume)?|巻|第)?\s*([0-9]{1,3}|[ivxlcdm]{1,8}|[IVXLCDM]{1,8})(?:\s*(?:巻|上|下))?(?:$|[\s.．:：)）\]、,，])/u,
  );

  if (explicitMatch?.[1]) {
    return normalizeVolumeToken(explicitMatch[1]);
  }

  const japaneseMatch = normalizedValue.match(/第\s*([一二三四五六七八九十百]+)\s*巻/u);

  if (japaneseMatch?.[1]) {
    return parseJapaneseVolume(japaneseMatch[1]);
  }

  return null;
}

export function hasMatchingAiIsbnVolume(input: {
  candidateTitle: string;
  fallbackTitle: string;
  title: string;
}) {
  const expectedVolume = extractAiIsbnVolume(input.title) ?? extractAiIsbnVolume(input.fallbackTitle);

  if (expectedVolume === null) {
    return true;
  }

  return extractAiIsbnVolume(input.candidateTitle) === expectedVolume;
}

function isValidIsbn10(isbn: string) {
  let sum = 0;

  for (let index = 0; index < 10; index += 1) {
    const character = isbn[index];
    const value = character === 'X' && index === 9 ? 10 : Number(character);

    if (!Number.isInteger(value)) {
      return false;
    }

    sum += value * (10 - index);
  }

  return sum % 11 === 0;
}

function isValidIsbn13(isbn: string) {
  if (!/^[0-9]{13}$/.test(isbn)) {
    return false;
  }

  const sum = isbn
    .slice(0, 12)
    .split('')
    .reduce((total, digit, index) => total + (Number(digit) * (index % 2 === 0 ? 1 : 3)), 0);
  const checkDigit = (10 - (sum % 10)) % 10;

  return checkDigit === Number(isbn[12]);
}

function normalizeVolumeToken(value: string) {
  const normalizedValue = value.normalize('NFKC').trim();
  const numericVolume = Number(normalizedValue);

  if (Number.isInteger(numericVolume) && numericVolume > 0) {
    return numericVolume;
  }

  return parseRomanVolume(normalizedValue);
}

function parseRomanVolume(value: string) {
  const romanValues = new Map([
    ['I', 1],
    ['V', 5],
    ['X', 10],
    ['L', 50],
    ['C', 100],
    ['D', 500],
    ['M', 1000],
  ]);
  let total = 0;
  let previousValue = 0;

  for (const character of value.toUpperCase().split('').reverse()) {
    const currentValue = romanValues.get(character);

    if (!currentValue) {
      return null;
    }

    total += currentValue < previousValue ? -currentValue : currentValue;
    previousValue = Math.max(previousValue, currentValue);
  }

  return total > 0 ? total : null;
}

function parseJapaneseVolume(value: string) {
  const digitValues = new Map([
    ['一', 1],
    ['二', 2],
    ['三', 3],
    ['四', 4],
    ['五', 5],
    ['六', 6],
    ['七', 7],
    ['八', 8],
    ['九', 9],
  ]);

  if (value === '十') {
    return 10;
  }

  const tenParts = value.split('十');

  if (tenParts.length === 2) {
    const tens = tenParts[0] ? digitValues.get(tenParts[0]) : 1;
    const ones = tenParts[1] ? digitValues.get(tenParts[1]) : 0;

    return tens && ones !== undefined ? (tens * 10) + ones : null;
  }

  return digitValues.get(value) ?? null;
}
