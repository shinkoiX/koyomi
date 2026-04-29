import {type CSSProperties, type MouseEvent} from 'react';

import {messages} from '@/i18n';

const readerChapterHeadingStyle: CSSProperties = {
  color: 'var(--color-fg-primary)',
  fontFamily: 'ui-sans-serif, system-ui, sans-serif',
  fontSize: '1.875rem',
  fontWeight: 700,
  lineHeight: 1.2,
  marginBottom: '3rem',
  textAlign: 'center',
};

const readerContentStyle: CSSProperties = {
  WebkitTouchCallout: 'none',
  WebkitUserSelect: 'text',
  userSelect: 'text',
};

interface ReaderParagraphsProps {
  chapterParagraphs: string[];
  chapterTitle: string;
  onReaderLinkClick: (input: {chapterId: string; fragmentId: string | null}) => void;
}

export function ReaderParagraphs({
  chapterParagraphs,
  chapterTitle,
  onReaderLinkClick,
}: ReaderParagraphsProps) {
  const hasBodyChapterTitle = chapterParagraphs[0] ? isReaderHeadingParagraph(chapterParagraphs[0], chapterTitle) : false;

  return (
    <div
      className="reader-content space-y-8 font-serif text-lg leading-relaxed text-reader-text md:text-xl"
      onClick={(event) => handleReaderContentClick(event, onReaderLinkClick)}
      style={readerContentStyle}
    >
      {!hasBodyChapterTitle && (
        <h2
          className="reader-chapter-heading mb-12 text-center font-sans text-3xl font-bold leading-tight text-fg-primary"
          style={readerChapterHeadingStyle}
        >
          {chapterTitle}
        </h2>
      )}
      {chapterParagraphs.length > 0
        ? chapterParagraphs.map((paragraph, index) => renderReaderParagraph(paragraph, `${chapterTitle}-${index}`, index, chapterTitle))
        : <p>{messages.reader.emptyChapter}</p>}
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

function renderReaderParagraph(paragraph: string, key: string, index: number, chapterTitle: string) {
  const readerHeading = parseReaderHeadingParagraph(paragraph)
    ?? (index === 0 && hasMatchingReaderHeadingText(paragraph, chapterTitle) ? {html: paragraph} : null);

  if (readerHeading) {
    return (
      <h2
        key={key}
        dangerouslySetInnerHTML={{__html: readerHeading.html}}
        data-reader-paragraph-index={index}
        className={index === 0
          ? 'reader-chapter-heading mb-12 text-center font-sans text-3xl font-bold leading-tight text-fg-primary'
          : 'reader-section-heading text-xl font-bold text-fg-primary'}
        style={index === 0 ? readerChapterHeadingStyle : undefined}
      />
    );
  }

  return (
    <p
      key={key}
      dangerouslySetInnerHTML={{__html: paragraph}}
      data-reader-paragraph-index={index}
      className="reader-paragraph"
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
