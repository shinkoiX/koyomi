import {XMLParser} from 'fast-xml-parser';

import {
  findTagNode,
  getOrderedNodeChildren,
  getOrderedNodeTagName,
} from './epubHtmlNodeUtils.js';
import {
  renderAnchorNode,
  renderImageNode,
  renderNodeAnchorTargets,
} from './readerHtmlLinks.js';
import type {OrderedXmlNode} from './epubReaderTypes.js';
import {
  escapeHtml,
  escapeHtmlAttribute,
  stripMarkupToText,
} from './epubXmlUtils.js';

const preserveOrderXmlParser = new XMLParser({
  ignoreAttributes: false,
  preserveOrder: true,
  trimValues: false,
});

const paragraphTags = new Set(['p', 'blockquote', 'pre', 'li', 'figcaption', 'dt', 'dd', 'caption', 'td', 'th']);
const paragraphHeadingTags = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const containerTags = new Set([
  'html',
  'body',
  'section',
  'article',
  'div',
  'main',
  'aside',
  'nav',
  'ol',
  'ul',
  'table',
  'tbody',
  'thead',
  'tfoot',
  'tr',
  'figure',
]);
const inlineTags = new Set([
  'ruby',
  'rb',
  'rt',
  'rp',
  'span',
  'em',
  'strong',
  'b',
  'i',
  'u',
  'small',
  'sup',
  'sub',
  'cite',
  'code',
  'mark',
  's',
  'del',
  'ins',
  'kbd',
  'samp',
  'var',
  'br',
  'wbr',
]);
const ignoredTags = new Set(['script', 'style', 'math', 'iframe', 'object']);

export function extractDocumentTitle(markup: string) {
  const titleMatch = markup.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const headingMatch = markup.match(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/i);

  return stripMarkupToText(titleMatch?.[1] ?? headingMatch?.[1] ?? '');
}

export function extractParagraphsFromMarkup(
  bookId: string,
  documentPath: string,
  markup: string,
  chapterIdByTarget: Map<string, string>,
  resourceVersion: string,
) {
  const document = preserveOrderXmlParser.parse(markup) as OrderedXmlNode[];
  const bodyNode = findTagNode(document, 'body', ignoredTags);
  const bodyNodes = bodyNode ? getOrderedNodeChildren(bodyNode, 'body') : document;
  const paragraphs = collectParagraphHtml(bookId, documentPath, bodyNodes, chapterIdByTarget, resourceVersion);
  const bodyAnchorTargets = bodyNode ? renderNodeAnchorTargets(bodyNode) : '';

  if (bodyAnchorTargets) {
    if (paragraphs.length > 0) {
      paragraphs[0] = `${bodyAnchorTargets}${paragraphs[0]}`;
    } else {
      paragraphs.push(bodyAnchorTargets);
    }
  }

  return paragraphs;
}

export function markLeadingChapterTitleParagraph(paragraphs: string[], chapterTitle: string) {
  const [firstParagraph, ...remainingParagraphs] = paragraphs;

  if (!firstParagraph || isReaderHeadingBlock(firstParagraph)) {
    return paragraphs;
  }

  if (!hasMatchingReaderHeadingText(firstParagraph, chapterTitle)) {
    return paragraphs;
  }

  return [renderReaderHeadingBlock('h2', firstParagraph), ...remainingParagraphs];
}

function collectParagraphHtml(
  bookId: string,
  documentPath: string,
  nodes: OrderedXmlNode[],
  chapterIdByTarget: Map<string, string>,
  resourceVersion: string,
) {
  const paragraphs: string[] = [];
  let inlineBuffer = '';

  const flushInlineBuffer = () => {
    if (!hasReadableHtml(inlineBuffer)) {
      inlineBuffer = '';
      return;
    }

    paragraphs.push(inlineBuffer.trim());
    inlineBuffer = '';
  };

  for (const node of nodes) {
    const tagName = getOrderedNodeTagName(node);

    if (!tagName) {
      continue;
    }

    if (tagName === '#text') {
      inlineBuffer += renderTextNode(String(node['#text'] ?? ''));
      continue;
    }

    if (ignoredTags.has(tagName)) {
      continue;
    }

    if (tagName === 'br') {
      inlineBuffer += '<br />';
      continue;
    }

    if (paragraphTags.has(tagName) || paragraphHeadingTags.has(tagName)) {
      const inlinePrefix = takeAnchorOnlyInlineBuffer();

      flushInlineBuffer();
      const html = `${inlinePrefix}${renderNodeAnchorTargets(node)}${renderInlineNodes(
        bookId,
        documentPath,
        getOrderedNodeChildren(node, tagName),
        chapterIdByTarget,
        resourceVersion,
      )}`;

      if (hasReadableHtml(html)) {
        paragraphs.push(paragraphHeadingTags.has(tagName) ? renderReaderHeadingBlock(tagName, html) : html.trim());
      }

      continue;
    }

    if (containerTags.has(tagName)) {
      const inlinePrefix = `${takeAnchorOnlyInlineBuffer()}${renderNodeAnchorTargets(node)}`;

      flushInlineBuffer();
      const nestedParagraphs = collectParagraphHtml(
        bookId,
        documentPath,
        getOrderedNodeChildren(node, tagName),
        chapterIdByTarget,
        resourceVersion,
      );

      if (inlinePrefix) {
        if (nestedParagraphs.length > 0) {
          nestedParagraphs[0] = `${inlinePrefix}${nestedParagraphs[0]}`;
        } else {
          paragraphs.push(inlinePrefix);
        }
      }

      paragraphs.push(...nestedParagraphs);
      continue;
    }

    inlineBuffer += renderInlineNode(bookId, documentPath, node, chapterIdByTarget, resourceVersion);
  }

  flushInlineBuffer();
  return paragraphs;

  function takeAnchorOnlyInlineBuffer() {
    if (!isAnchorOnlyHtml(inlineBuffer)) {
      return '';
    }

    const anchorPrefix = inlineBuffer;
    inlineBuffer = '';
    return anchorPrefix;
  }
}

function renderReaderHeadingBlock(tagName: string, html: string) {
  return `<span class="reader-heading-source" data-reader-heading-level="${escapeHtmlAttribute(tagName.slice(1))}">${html.trim()}</span>`;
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

function isReaderHeadingBlock(value: string) {
  return /^<span class="reader-heading-source" data-reader-heading-level="[1-6]">[\s\S]*<\/span>$/.test(value.trim());
}

function renderInlineNodes(
  bookId: string,
  documentPath: string,
  nodes: OrderedXmlNode[],
  chapterIdByTarget: Map<string, string>,
  resourceVersion: string,
) {
  return nodes
    .map((node) => renderInlineNode(bookId, documentPath, node, chapterIdByTarget, resourceVersion))
    .join('');
}

function renderInlineNode(
  bookId: string,
  documentPath: string,
  node: OrderedXmlNode,
  chapterIdByTarget: Map<string, string>,
  resourceVersion: string,
): string {
  const tagName = getOrderedNodeTagName(node);

  if (!tagName) {
    return '';
  }

  if (tagName === '#text') {
    return renderTextNode(String(node['#text'] ?? ''));
  }

  if (ignoredTags.has(tagName)) {
    return '';
  }

  if (tagName === 'br') {
    return '<br />';
  }

  const children = getOrderedNodeChildren(node, tagName);
  const renderedChildren = renderInlineNodes(bookId, documentPath, children, chapterIdByTarget, resourceVersion);

  if (tagName === 'img' || tagName === 'image') {
    return renderImageNode(bookId, documentPath, node, resourceVersion);
  }

  if (tagName === 'a') {
    return renderAnchorNode(documentPath, node, renderedChildren, chapterIdByTarget);
  }

  if (inlineTags.has(tagName)) {
    if (tagName === 'wbr') {
      return '<wbr />';
    }

    return `${renderNodeAnchorTargets(node)}<${tagName}>${renderedChildren}</${tagName}>`;
  }

  if (paragraphTags.has(tagName) || paragraphHeadingTags.has(tagName) || containerTags.has(tagName)) {
    return `${renderNodeAnchorTargets(node)}${renderedChildren}`;
  }

  return renderedChildren;
}

function renderTextNode(value: string) {
  const normalizedValue = value
    .replace(/\r/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\u00a0/g, ' ');

  return escapeHtml(normalizedValue);
}

function hasReadableHtml(value: string) {
  return stripMarkupToText(value).length > 0 || /<img\b/i.test(value);
}

function isAnchorOnlyHtml(value: string) {
  return value.length > 0 && stripReaderAnchorTargets(value).trim().length === 0;
}

function stripReaderAnchorTargets(value: string) {
  return value.replace(/<span\b[^>]*class="reader-anchor-target"[^>]*><\/span>/g, '');
}
