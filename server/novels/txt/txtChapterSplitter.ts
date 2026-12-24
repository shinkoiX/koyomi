import type {ParsedChapter} from '../../epub/epubReaderTypes.js';
import {escapeHtml} from '../../epub/epubXmlUtils.js';

const maxChapterTitleLength = 64;
const maxChapterCharacters = 25_000;
const chapterHeadingPatterns = [
  /^第[零一二三四五六七八九十百千万〇两0-9０-９]{1,9}[章回卷节话幕篇部集](?:\s|$|[：:、.\-—（(【[])/u,
  /^第[零一二三四五六七八九十百千万〇0-9０-９]{1,6}[話章巻部節幕](?:\s|$|[：:\u3000\-—「『（(])/u,
  /^(?:序章|序幕|序言|前言|楔子|引子|尾声|终章|最终章|后记|番外(?:\s*[^\s]{0,20})?|间章|幕间|プロローグ|エピローグ|あとがき|終章|番外編)(?:\s|$|[：:、.\-—\u3000「『（(])/u,
  /^(?:chapter|prologue|epilogue|interlude|part|volume|book|episode)(?:\s+(?:[0-9]+|[ivxlcdm]+)|\s*[:.\-—]|$)/i,
];
const sentenceEndingPattern = /[。！？!?，,；;：:]$/u;
const metadataTitlePattern = /^(?:书名|書名|作品名|标题|タイトル|title)\s*[：:]\s*(.+)$/iu;
const metadataAuthorPattern = /^(?:作者|著者|author)\s*[：:]\s*(.+)$/iu;

interface RawTxtSection {
  hasExplicitHeading: boolean;
  paragraphs: string[];
  title: string;
}

export function extractTxtMetadataHints(text: string, fallbackTitle: string) {
  const previewLines = text.split('\n').slice(0, 20).map((line) => line.trim()).filter(Boolean);
  let title = '';
  let author = '';

  for (const line of previewLines) {
    if (!title) {
      const titleMatch = metadataTitlePattern.exec(line);

      if (titleMatch?.[1]) {
        title = titleMatch[1].trim().replace(/^[《「『]+|[》」』]+$/g, '');
        continue;
      }
    }

    if (!author) {
      const authorMatch = metadataAuthorPattern.exec(line);

      if (authorMatch?.[1]) {
        author = authorMatch[1].trim();
      }
    }
  }

  return {
    author,
    title: title || fallbackTitle,
  };
}

export function splitTxtIntoChapters(text: string, fallbackTitle: string): ParsedChapter[] {
  const lines = text.split('\n');
  const rawSections = collectRawSections(lines, fallbackTitle);
  const chapters: ParsedChapter[] = [];

  for (const section of rawSections) {
    const chunkedSections = splitOversizedSection(section);

    for (const chunk of chunkedSections) {
      const renderedParagraphs = chunk.paragraphs.map((paragraph, index) => {
        const escaped = escapeHtml(paragraph);

        if (index === 0 && chunk.hasExplicitHeading && paragraph === chunk.title) {
          return `<span class="reader-heading-source" data-reader-heading-level="2">${escaped}</span>`;
        }

        return escaped;
      });

      if (renderedParagraphs.length === 0) {
        continue;
      }

      const order = chapters.length + 1;
      chapters.push({
        id: `txt-chapter-${order}`,
        implicitTitle: !section.hasExplicitHeading,
        ...(!section.hasExplicitHeading && {bookTitleSuffix: chunk.title.slice(section.title.length)}),
        order,
        paragraphs: renderedParagraphs,
        title: chunk.title,
      });
    }
  }

  if (chapters.length === 0) {
    return [{
      id: 'txt-chapter-1',
      order: 1,
      paragraphs: [`${escapeHtml(fallbackTitle)} does not include readable paragraph content yet.`],
      title: fallbackTitle,
      bookTitleSuffix: '',
    }];
  }

  return chapters;
}

function collectRawSections(lines: string[], fallbackTitle: string): RawTxtSection[] {
  const sections: RawTxtSection[] = [];
  let currentSection: RawTxtSection | null = null;
  let prefaceParagraphs: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      continue;
    }

    if (isChapterHeadingLine(line)) {
      if (!currentSection && prefaceParagraphs.length > 0) {
        sections.push({
          hasExplicitHeading: false,
          paragraphs: prefaceParagraphs,
          title: fallbackTitle,
        });
        prefaceParagraphs = [];
      } else if (currentSection) {
        sections.push(currentSection);
      }

      currentSection = {
        hasExplicitHeading: true,
        paragraphs: [line],
        title: line,
      };
      continue;
    }

    if (currentSection) {
      currentSection.paragraphs.push(line);
    } else {
      prefaceParagraphs.push(line);
    }
  }

  if (currentSection) {
    sections.push(currentSection);
  } else if (prefaceParagraphs.length > 0) {
    sections.push({
      hasExplicitHeading: false,
      paragraphs: prefaceParagraphs,
      title: fallbackTitle,
    });
  }

  return sections;
}

function splitOversizedSection(section: RawTxtSection): RawTxtSection[] {
  const totalCharacters = section.paragraphs.reduce((total, paragraph) => total + paragraph.length, 0);

  if (totalCharacters <= maxChapterCharacters) {
    return [section];
  }

  const chunks: string[][] = [];
  let currentChunk: string[] = [];
  let currentCharacters = 0;

  for (const paragraph of section.paragraphs) {
    if (currentChunk.length > 0 && currentCharacters + paragraph.length > maxChapterCharacters) {
      chunks.push(currentChunk);
      currentChunk = [];
      currentCharacters = 0;
    }

    currentChunk.push(paragraph);
    currentCharacters += paragraph.length;
  }

  if (currentChunk.length > 0) {
    chunks.push(currentChunk);
  }

  return chunks.map((paragraphs, index) => ({
    hasExplicitHeading: index === 0 && section.hasExplicitHeading,
    paragraphs,
    title: chunks.length > 1 ? `${section.title} (${index + 1}/${chunks.length})` : section.title,
  }));
}

export function isChapterHeadingLine(line: string) {
  if (line.length === 0 || line.length > maxChapterTitleLength) {
    return false;
  }

  if (sentenceEndingPattern.test(line)) {
    return false;
  }

  return chapterHeadingPatterns.some((pattern) => pattern.test(line));
}
