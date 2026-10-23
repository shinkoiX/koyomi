import type {CSSProperties} from 'react';

import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';
import {
  getReaderContentStyle,
  getReaderHeadingStyle,
  getReaderParagraphStyle,
  getReaderSectionHeadingStyle,
} from '@/features/reader/models/readerAppearanceSettings';
import type {ReaderPageFlow} from '@/features/reader/models/readerPageFlow';
import {messages} from '@/i18n';

export const readerIllustrationBlockClassName = 'reader-illustration-block';
export const readerMeasurableIllustrationClassName = 'reader-illustration-measurable';

export function buildReaderPageChapterHtml(
  flow: ReaderPageFlow,
  chapterTitle: string,
  chapterParagraphs: string[],
  settings: ReaderAppearanceSettings,
) {
  const hasBodyChapterTitle = chapterParagraphs[0]
    ? isReaderHeadingParagraph(chapterParagraphs[0], chapterTitle)
    : false;
  const headingStyle = getReaderPageHeadingStyle(flow, settings);
  const paragraphStyle = getReaderPageParagraphStyle(flow, settings);
  const sectionHeadingStyle = getReaderPageSectionHeadingStyle(flow, settings);
  const body = chapterParagraphs.length > 0
    ? chapterParagraphs.map((paragraph, index) => renderReaderParagraph({
      chapterTitle,
      headingStyle,
      index,
      paragraph,
      paragraphStyle,
      sectionHeadingStyle,
    })).join('')
    : `<p class="reader-paragraph" style="${styleToAttribute(paragraphStyle)}">${escapeHtml(messages.reader.emptyChapter)}</p>`;

  return [
    !hasBodyChapterTitle
      ? `<h2 class="reader-chapter-heading" style="${styleToAttribute(headingStyle)}">${escapeHtml(chapterTitle)}</h2>`
      : '',
    body,
  ].join('');
}

export function getReaderPageContentStyle(settings: ReaderAppearanceSettings) {
  return getReaderContentStyle(settings);
}

function getReaderPageParagraphStyle(
  flow: ReaderPageFlow,
  settings: ReaderAppearanceSettings,
): CSSProperties {
  if (flow === 'vertical') {
    return {
      marginBottom: 0,
      marginLeft: `${settings.paragraphSpacing}rem`,
    };
  }

  return getReaderParagraphStyle(settings);
}

function getReaderPageHeadingStyle(
  flow: ReaderPageFlow,
  settings: ReaderAppearanceSettings,
): CSSProperties {
  if (flow === 'vertical') {
    const headingSpacing = Math.max(settings.paragraphSpacing + 1, 2);

    return {
      ...getReaderHeadingStyle(settings),
      marginBottom: 0,
      marginLeft: `${headingSpacing}rem`,
    };
  }

  return getReaderHeadingStyle(settings);
}

function getReaderPageSectionHeadingStyle(
  flow: ReaderPageFlow,
  settings: ReaderAppearanceSettings,
): CSSProperties {
  if (flow === 'vertical') {
    return {
      marginBottom: 0,
      marginLeft: `${Math.max(settings.paragraphSpacing, 1.5)}rem`,
    };
  }

  return getReaderSectionHeadingStyle(settings);
}

function renderReaderParagraph({
  chapterTitle,
  headingStyle,
  index,
  paragraph,
  paragraphStyle,
  sectionHeadingStyle,
}: {
  chapterTitle: string;
  headingStyle: CSSProperties;
  index: number;
  paragraph: string;
  paragraphStyle: CSSProperties;
  sectionHeadingStyle: CSSProperties;
}) {
  const readerHeading = parseReaderHeadingParagraph(paragraph)
    ?? (index === 0 && hasMatchingReaderHeadingText(paragraph, chapterTitle) ? {html: paragraph} : null);
  // Image-only headings (illustrated title pages) paginate as illustrations so
  // their size is reserved before the image loads.
  const headingIllustrationHtml = readerHeading && isStandaloneBlockImageParagraph(readerHeading.html)
    ? readerHeading.html
    : null;

  if (readerHeading && headingIllustrationHtml === null) {
    return [
      `<h2 data-reader-paragraph-index="${index}"`,
      ` class="${index === 0 ? 'reader-chapter-heading' : 'reader-section-heading'}"`,
      ` style="${styleToAttribute(index === 0 ? headingStyle : sectionHeadingStyle)}">`,
      readerHeading.html,
      '</h2>',
    ].join('');
  }

  const paragraphHtml = headingIllustrationHtml ?? paragraph;
  const isIllustrationBlock = isStandaloneBlockImageParagraph(paragraphHtml);
  const isMeasurableIllustration = isIllustrationBlock
    && hasStableBlockImageDimensions(paragraphHtml);
  const renderedParagraphStyle = isIllustrationBlock
    ? {
        ...paragraphStyle,
        marginBottom: 0,
        marginLeft: 0,
        marginRight: 0,
        marginTop: 0,
      }
    : paragraphStyle;

  return [
    `<p data-reader-paragraph-index="${index}"`,
    ` class="reader-paragraph${isIllustrationBlock ? ` ${readerIllustrationBlockClassName}` : ''}${isMeasurableIllustration ? ` ${readerMeasurableIllustrationClassName}` : ''}"`,
    ` style="${styleToAttribute(renderedParagraphStyle)}">`,
    paragraphHtml,
    '</p>',
  ].join('');
}

export function isStandaloneBlockImageParagraph(paragraph: string) {
  if (readBlockImageTags(paragraph).length === 0) {
    return false;
  }

  return paragraph
    .replace(/<[^>]+>/g, '')
    .replace(/&(?:nbsp|#0*160|#x0*a0);/gi, ' ')
    .trim().length === 0;
}

export function hasStableBlockImageDimensions(paragraph: string) {
  const imageTags = readBlockImageTags(paragraph);
  return imageTags.length > 0 && imageTags.every((imageTag) => (
    /\bwidth="[1-9]\d*"/i.test(imageTag)
    && /\bheight="[1-9]\d*"/i.test(imageTag)
  ));
}

function readBlockImageTags(paragraph: string) {
  return Array.from(
    paragraph.matchAll(/<img\b[^>]*\bclass="[^"]*\breader-image-block\b[^"]*"[^>]*>/gi),
    (match) => match[0],
  );
}

function parseReaderHeadingParagraph(paragraph: string) {
  const match = paragraph.trim().match(/^<span class="reader-heading-source" data-reader-heading-level="[1-6]">([\s\S]*)<\/span>$/);
  return match ? {html: match[1] ?? ''} : null;
}

function isReaderHeadingParagraph(paragraph: string, chapterTitle: string) {
  return parseReaderHeadingParagraph(paragraph) !== null || hasMatchingReaderHeadingText(paragraph, chapterTitle);
}

function hasMatchingReaderHeadingText(html: string, chapterTitle: string) {
  const paragraphText = normalizeReaderHeadingText(stripMarkupToText(stripRubyAnnotationHtml(html)));
  const titleText = normalizeReaderHeadingText(chapterTitle);
  return paragraphText.length > 0 && paragraphText === titleText;
}

function normalizeReaderHeadingText(value: string) {
  return value
    .normalize('NFKC')
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

function stripRubyAnnotationHtml(value: string) {
  return value
    .replace(/<rt\b[^>]*>[\s\S]*?<\/rt>/gi, '')
    .replace(/<rp\b[^>]*>[\s\S]*?<\/rp>/gi, '');
}

function stripMarkupToText(value: string) {
  const textWithEntities = value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const parser = document.createElement('textarea');
  parser.innerHTML = textWithEntities;
  return parser.value;
}

function styleToAttribute(style: CSSProperties) {
  return Object.entries(style)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => `${toKebabCase(key)}:${String(value).replaceAll('"', '&quot;')}`)
    .join(';');
}

function toKebabCase(value: string) {
  return value.replace(/[A-Z]/g, (match) => `-${match.toLowerCase()}`);
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
