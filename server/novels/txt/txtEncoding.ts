import chardet from 'chardet';
import iconv from 'iconv-lite';

const encodingSampleBytes = 64 * 1024;
const strictUtf8Decoder = new TextDecoder('utf-8', {fatal: true});

export function decodeTextBuffer(buffer: Buffer): string {
  if (buffer.length === 0) {
    return '';
  }

  const bomDecoded = decodeByBom(buffer);

  if (bomDecoded !== null) {
    return normalizeDecodedText(bomDecoded);
  }

  const strictUtf8 = tryDecodeStrictUtf8(buffer);

  if (strictUtf8 !== null) {
    return normalizeDecodedText(strictUtf8);
  }

  const detectedEncoding = detectBufferEncoding(buffer);
  const decodedText = detectedEncoding && iconv.encodingExists(detectedEncoding)
    ? iconv.decode(buffer, detectedEncoding)
    : buffer.toString('utf8');

  return normalizeDecodedText(decodedText);
}

function decodeByBom(buffer: Buffer): string | null {
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return buffer.subarray(3).toString('utf8');
  }

  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return iconv.decode(buffer.subarray(2), 'utf16-le');
  }

  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    return iconv.decode(buffer.subarray(2), 'utf16-be');
  }

  return null;
}

function tryDecodeStrictUtf8(buffer: Buffer): string | null {
  try {
    return strictUtf8Decoder.decode(buffer);
  } catch {
    return null;
  }
}

function detectBufferEncoding(buffer: Buffer): string | null {
  const sample = buffer.length > encodingSampleBytes
    ? buffer.subarray(0, encodingSampleBytes)
    : buffer;
  const detected = chardet.detect(sample);

  if (!detected) {
    return null;
  }

  return normalizeEncodingName(detected);
}

function normalizeEncodingName(encoding: string) {
  const normalized = encoding.trim().toLowerCase();

  if (normalized === 'gb2312' || normalized === 'gbk' || normalized === 'gb18030') {
    return 'gb18030';
  }

  if (normalized === 'shift_jis' || normalized === 'shift-jis' || normalized === 'sjis') {
    return 'shift_jis';
  }

  if (normalized === 'euc-jp' || normalized === 'eucjp') {
    return 'euc-jp';
  }

  if (normalized === 'big5' || normalized === 'big5-hkscs') {
    return 'big5';
  }

  if (normalized === 'iso-8859-1' || normalized === 'windows-1252') {
    return 'win1252';
  }

  return normalized;
}

function normalizeDecodedText(value: string) {
  return value
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n');
}
