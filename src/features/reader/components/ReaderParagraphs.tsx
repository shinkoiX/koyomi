import {type CSSProperties, type MouseEvent, type ReactNode} from 'react';

import type {ReaderAppearanceSettings} from '@/features/reader/config/appearanceSettings';
import {
  getReaderContentStyle,
  getReaderHeadingStyle,
  getReaderParagraphStyle,
  getReaderSectionHeadingStyle,
} from '@/features/reader/models/readerAppearanceSettings';
import {messages} from '@/i18n';

interface ReaderParagraphsProps {
  afterContent?: ReactNode;
  beforeContent?: ReactNode;
  chapterParagraphs: string[];
  chapterTitle: string;
  onReaderLinkClick: (input: {chapterId: string; fragmentId: string | null}) => void;
  readerAppearanceSettings: ReaderAppearanceSettings;
}

export function ReaderParagraphs({
  afterContent,
  beforeContent,
  chapterParagraphs,
  chapterTitle,
  onReaderLinkClick,
  readerAppearanceSettings,
}: ReaderParagraphsProps) {
  const hasBodyChapterTitle = chapterParagraphs[0] ? isReaderHeadingParagraph(chapterParagraphs[0], chapterTitle) : false;
  const headingStyle = getReaderHeadingStyle(readerAppearanceSettings);
  const paragraphStyle = getReaderParagraphStyle(readerAppearanceSettings);
  const sectionHeadingStyle = getReaderSectionHeadingStyle(readerAppearanceSettings);

  return (
    <div
      className="reader-content"
      onClick={(event) => handleReaderContentClick(event, onReaderLinkClick)}
      style={getReaderContentStyle(readerAppearanceSettings)}
    >
      {beforeContent}
      {!hasBodyChapterTitle && (
        <h2
          className="reader-chapter-heading"
          style={headingStyle}
        >
          {chapterTitle}
        </h2>
      )}
      {chapterParagraphs.length > 0
        ? chapterParagraphs.map((paragraph, index) => renderReaderParagraph({
          chapterTitle,
          headingStyle,
          index,
          key: `${chapterTitle}-${index}`,
          paragraph,
          paragraphStyle,
          sectionHeadingStyle,
        }))
        : <p style={paragraphStyle}>{messages.reader.emptyChapter}</p>}
      {afterContent}
    </div>
  );
}

function handleReaderContentClick(
  event: MouseEvent<HTMLDivElement>,
  onReaderLinkClick: ReaderParagraphsProps['onReaderLinkClick'],
) {
  const linkElement = (event.target instanceof Element
    ? event.target.closest('a[data-reader-target-chapter]')
    : null) as HTMLAnchorElement | null;

  if (!linkElement) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();

  const chapterId = linkElement.dataset.readerTargetChapter;

  if (!chapterId) {
    return;
  }

  onReaderLinkClick({
    chapterId,
    fragmentId: linkElement.dataset.readerTargetFragment ?? null,
  });
}

function renderReaderParagraph({
  chapterTitle,
  headingStyle,
  index,
  key,
  paragraph,
  paragraphStyle,
  sectionHeadingStyle,
}: {
  chapterTitle: string;
  headingStyle: CSSProperties;
  index: number;
  key: string;
  paragraph: string;
  paragraphStyle: CSSProperties;
  sectionHeadingStyle: CSSProperties;
}) {
  const readerHeading = parseReaderHeadingParagraph(paragraph)
    ?? (index === 0 && hasMatchingReaderHeadingText(paragraph, chapterTitle) ? {html: paragraph} : null);

  if (readerHeading) {
    return (
      <h2
        key={key}
        dangerouslySetInnerHTML={{__html: readerHeading.html}}
        data-reader-paragraph-index={index}
        className={index === 0
          ? 'reader-chapter-heading'
          : 'reader-section-heading'}
        style={index === 0 ? headingStyle : sectionHeadingStyle}
      />
    );
  }

  return (
    <p
      key={key}
      dangerouslySetInnerHTML={{__html: paragraph}}
      data-reader-paragraph-index={index}
      className="reader-paragraph"
      style={paragraphStyle}
    />
  );
}

function parseReaderHeadingParagraph(paragraph: string) {
  const match = paragraph.trim().match(/^<span class="reader-heading-source" data-reader-heading-level="[1-6]">([\s\S]*)<\/span>$/);

  if (!match) {
    return null;
  }

  return {html: match[1] ?? ''};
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
