import type {ReaderBookPayload} from '@/features/library/models/types';

const textEncoder = new TextEncoder();

export function estimateReaderTextBytes(readerBook: ReaderBookPayload) {
  return textEncoder.encode(`${readerBook.selectedChapterTitle}\n${readerBook.chapterParagraphs.join('\n')}`).length;
}

export function extractReaderImageUrls(chapterParagraphs: string[]) {
  const parser = new DOMParser();
  const document = parser.parseFromString(`<div>${chapterParagraphs.join('')}</div>`, 'text/html');
  const imageUrls = new Set<string>();

  for (const imageElement of document.querySelectorAll('img[src]')) {
    const source = imageElement.getAttribute('src');

    if (source) {
      imageUrls.add(source);
    }
  }

  return [...imageUrls];
}

export function estimateDecodedImageBytes(image: Pick<HTMLImageElement, 'naturalWidth' | 'naturalHeight'>) {
  return image.naturalWidth * image.naturalHeight * 4;
}
