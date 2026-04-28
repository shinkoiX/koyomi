import path from 'node:path';

import {XMLParser} from 'fast-xml-parser';

import type {OrderedXmlNode} from './epubReaderTypes.js';
import {
  escapeHtml,
  escapeHtmlAttribute,
  firstString,
  resolveZipHref,
  safeDecodeUri,
  safeDecodeUriComponent,
  stripFragment,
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
  chapterIdByPath: Map<string, string>,
) {
  const document = preserveOrderXmlParser.parse(markup) as OrderedXmlNode[];
  const bodyNodes = findTagChildren(document, 'body') ?? document;
  return collectParagraphHtml(bookId, documentPath, bodyNodes, chapterIdByPath);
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
  chapterIdByPath: Map<string, string>,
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
        chapterIdByPath,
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
        chapterIdByPath,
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

    inlineBuffer += renderInlineNode(bookId, documentPath, node, chapterIdByPath);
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
  chapterIdByPath: Map<string, string>,
) {
  return nodes.map((node) => renderInlineNode(bookId, documentPath, node, chapterIdByPath)).join('');
}

function renderInlineNode(
  bookId: string,
  documentPath: string,
  node: OrderedXmlNode,
  chapterIdByPath: Map<string, string>,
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
  const renderedChildren = renderInlineNodes(bookId, documentPath, children, chapterIdByPath);

  if (tagName === 'img' || tagName === 'image') {
    return renderImageNode(bookId, documentPath, node);
  }

  if (tagName === 'a') {
    return renderAnchorNode(documentPath, node, renderedChildren, chapterIdByPath);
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

function renderImageNode(bookId: string, documentPath: string, node: OrderedXmlNode) {
  const attributes = getOrderedNodeAttributes(node);
  const rawSource = firstString(attributes['@_src'], attributes['@_href'], attributes['@_xlink:href']);

  if (!rawSource) {
    return '';
  }

  const resourcePath = stripFragment(resolveZipHref(path.posix.dirname(documentPath), rawSource));
  const source = buildReaderResourceUrl(bookId, resourcePath);
  const alt = escapeHtml(firstString(attributes['@_alt'], attributes['@_title']) ?? '');
  const originalClassName = firstString(attributes['@_class']) ?? '';
  const imageClassName = getReaderImageClassName(originalClassName);

  return `<img src="${escapeHtml(source)}" alt="${alt}"${imageClassName ? ` class="${imageClassName}"` : ''} />`;
}

function renderAnchorNode(
  documentPath: string,
  node: OrderedXmlNode,
  renderedChildren: string,
  chapterIdByPath: Map<string, string>,
) {
  const attributes = getOrderedNodeAttributes(node);
  const rawHref = firstString(attributes['@_href'], attributes['@_xlink:href']);
  const anchorTargets = renderNodeAnchorTargets(node);

  if (!rawHref) {
    return `${anchorTargets}${renderedChildren}`;
  }

  const linkAttributes = buildReaderLinkAttributes(documentPath, rawHref, chapterIdByPath);

  if (!linkAttributes) {
    return `${anchorTargets}${renderedChildren}`;
  }

  return `${anchorTargets}<a${linkAttributes}>${renderedChildren}</a>`;
}

function buildReaderLinkAttributes(
  documentPath: string,
  rawHref: string,
  chapterIdByPath: Map<string, string>,
) {
  if (isExternalHref(rawHref)) {
    return ` href="${escapeHtmlAttribute(rawHref)}" target="_blank" rel="noreferrer noopener"`;
  }

  const target = resolveReaderHrefTarget(documentPath, rawHref, chapterIdByPath);

  if (!target) {
    return null;
  }

  return [
    ` href="${escapeHtmlAttribute(target.fragment ? `#${target.fragment}` : '#')}"`,
    ' class="reader-link"',
    target.chapterId ? ` data-reader-target-chapter="${escapeHtmlAttribute(target.chapterId)}"` : '',
    target.fragment ? ` data-reader-target-fragment="${escapeHtmlAttribute(target.fragment)}"` : '',
  ].join('');
}

function resolveReaderHrefTarget(
  documentPath: string,
  rawHref: string,
  chapterIdByPath: Map<string, string>,
) {
  const [hrefPath, hrefFragment] = splitHrefFragment(rawHref);

  if (!hrefPath) {
    return {
      chapterId: chapterIdByPath.get(stripFragment(documentPath)) ?? '',
      fragment: hrefFragment,
    };
  }

  const targetPath = stripFragment(resolveZipHref(path.posix.dirname(documentPath), hrefPath));
  const targetChapterId = chapterIdByPath.get(targetPath);

  if (!targetChapterId) {
    return null;
  }

  return {
    chapterId: targetChapterId,
    fragment: hrefFragment,
  };
}

function splitHrefFragment(rawHref: string): [string, string] {
  const [hrefPath = '', ...fragmentParts] = safeDecodeUri(rawHref).split('#');
  return [hrefPath, safeDecodeUriComponent(fragmentParts.join('#'))];
}

function renderNodeAnchorTargets(node: OrderedXmlNode) {
  return renderAnchorTargets(getOrderedNodeAttributes(node));
}

function renderAnchorTargets(attributes: Record<string, unknown>) {
  const anchorNames = Array.from(new Set([
    firstString(attributes['@_id']) ?? '',
    firstString(attributes['@_name']) ?? '',
  ].filter(Boolean)));

  return anchorNames
    .map((anchorName) =>
      `<span id="${escapeHtmlAttribute(anchorName)}" class="reader-anchor-target"></span>`)
    .join('');
}

function getOrderedNodeTagName(node: OrderedXmlNode) {
  return Object.keys(node).find((key) => key !== ':@') ?? null;
}

function getOrderedNodeChildren(node: OrderedXmlNode, tagName: string) {
  const value = node[tagName];
  return Array.isArray(value) ? (value as OrderedXmlNode[]) : [];
}

function getOrderedNodeAttributes(node: OrderedXmlNode) {
  const value = node[':@'];

  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }

  return {};
}

function findTagChildren(nodes: OrderedXmlNode[], tagName: string): OrderedXmlNode[] | null {
  for (const node of nodes) {
    const nodeTagName = getOrderedNodeTagName(node);

    if (!nodeTagName) {
      continue;
    }

    if (nodeTagName === tagName) {
      return getOrderedNodeChildren(node, nodeTagName);
    }

    if (nodeTagName === '#text' || ignoredTags.has(nodeTagName)) {
      continue;
    }

    const children = getOrderedNodeChildren(node, nodeTagName);

    if (children.length === 0) {
      continue;
    }

    const nestedChildren = findTagChildren(children, tagName);

    if (nestedChildren) {
      return nestedChildren;
    }
  }

  return null;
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

function buildReaderResourceUrl(bookId: string, resourcePath: string) {
  const searchParams = new URLSearchParams({path: resourcePath});
  return `/api/books/${encodeURIComponent(bookId)}/resource?${searchParams.toString()}`;
}

function getReaderImageClassName(originalClassName: string) {
  const classNames = originalClassName.split(/\s+/).filter(Boolean);

  if (classNames.includes('gaiji')) {
    return 'reader-image-inline';
  }

  if (classNames.includes('fit')) {
    return 'reader-image-block';
  }

  return 'reader-image-block';
}

function isExternalHref(value: string) {
  return /^(https?:|mailto:|tel:)/i.test(value);
}
