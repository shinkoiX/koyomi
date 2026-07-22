import {
  readerIllustrationBlockClassName,
  readerMeasurableIllustrationClassName,
} from '@/features/reader/models/readerPageHtml';

interface ReaderImageDimensions {
  height: number;
  width: number;
}

const blockImageSelector = 'img.reader-image-block';

export function createReaderPaginationNodes(
  source: HTMLElement,
  pageWidth: number,
  pageHeight: number,
) {
  return [...source.childNodes].flatMap((node) => {
    const clonedNode = node.cloneNode(true);

    if (!isIllustrationElement(clonedNode)) {
      return [clonedNode];
    }

    const imageCount = clonedNode.querySelectorAll(blockImageSelector).length;

    if (imageCount <= 1) {
      stabilizeIllustrationDimensions(clonedNode, pageWidth, pageHeight);
      return [clonedNode];
    }

    return Array.from({length: imageCount}, (_, imageIndex) => {
      const illustration = clonedNode.cloneNode(true) as HTMLElement;
      const images = [...illustration.querySelectorAll(blockImageSelector)];

      for (const [index, image] of images.entries()) {
        if (index !== imageIndex) {
          image.remove();
        }
      }

      illustration.querySelectorAll('br').forEach((lineBreak) => lineBreak.remove());

      if (imageIndex > 0) {
        illustration.querySelectorAll('.reader-anchor-target').forEach((anchor) => anchor.remove());
        illustration.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
      }

      stabilizeIllustrationDimensions(illustration, pageWidth, pageHeight);
      return illustration;
    });
  });
}

export function fitReaderImageDimensions(
  dimensions: ReaderImageDimensions,
  pageWidth: number,
  pageHeight: number,
): ReaderImageDimensions {
  const scale = Math.min(
    1,
    pageWidth / dimensions.width,
    pageHeight / dimensions.height,
  );

  return {
    height: roundDownLayoutSize(dimensions.height * scale),
    width: roundDownLayoutSize(dimensions.width * scale),
  };
}

function isIllustrationElement(node: Node): node is HTMLElement {
  return node.nodeType === Node.ELEMENT_NODE
    && (node as Element).classList.contains(readerIllustrationBlockClassName);
}

function stabilizeIllustrationDimensions(
  illustration: HTMLElement,
  pageWidth: number,
  pageHeight: number,
) {
  const image = illustration.querySelector<HTMLImageElement>(blockImageSelector);
  const dimensions = image ? readImageDimensions(image) : null;

  if (!image || !dimensions) {
    illustration.classList.remove(readerMeasurableIllustrationClassName);
    return;
  }

  const fittedDimensions = fitReaderImageDimensions(dimensions, pageWidth, pageHeight);
  const height = `${fittedDimensions.height}px`;
  const width = `${fittedDimensions.width}px`;
  image.style.height = height;
  image.style.maxHeight = height;
  image.style.maxWidth = width;
  image.style.width = width;
  illustration.classList.add(readerMeasurableIllustrationClassName);
}

function readImageDimensions(image: HTMLImageElement): ReaderImageDimensions | null {
  const width = readPositiveNumber(image.getAttribute('width'));
  const height = readPositiveNumber(image.getAttribute('height'));
  return width !== null && height !== null ? {height, width} : null;
}

function readPositiveNumber(value: string | null) {
  if (!value || !/^[1-9]\d*(?:\.\d+)?$/.test(value)) {
    return null;
  }

  return Number(value);
}

function roundDownLayoutSize(value: number) {
  return Math.floor(value * 1_000) / 1_000;
}
