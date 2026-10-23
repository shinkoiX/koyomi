import {XMLParser} from 'fast-xml-parser';

import {wrapStyledBlock, type EpubStyledElement} from '../../shared/epubBookStyles/epubStyledMarkup.js';
import {bookStyleScopeId} from '../../shared/epubBookStyles/epubBookStyleIdentity.js';

import {
  containerTags,
  ignoredTags,
  paragraphHeadingTags,
  paragraphTags,
} from './epubChapterTags.js';
import {findTagNode, getOrderedNodeChildren, getOrderedNodeTagName} from './epubHtmlNodeUtils.js';
import type {OrderedXmlNode} from './epubReaderTypes.js';
import {
  renderStyledInlineNodes,
  toStyledElement,
  type ChapterHtmlContext,
} from './epubStyledInlineHtml.js';
import {escapeHtml, escapeHtmlAttribute, stripMarkupToText} from './epubXmlUtils.js';
import {renderNodeAnchorTargets} from './readerHtmlLinks.js';

const preserveOrderXmlParser = new XMLParser({
  ignoreAttributes: false,
  preserveOrder: true,
  trimValues: false,
});

export function extractDocumentTitle(markup: string) {
  const titleMatch = markup.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const headingMatch = markup.match(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/i);

  return stripMarkupToText(titleMatch?.[1] ?? headingMatch?.[1] ?? '');
}

// Splits a spine document into reader paragraphs. Each paragraph keeps the book's markup and its
// ancestor chain (see shared/epubBookStyles) so the scoped book stylesheet applies.
export function extractParagraphsFromMarkup(
  bookId: string,
  documentPath: string,
  markup: string,
  chapterIdByTarget: Map<string, string>,
  resourceVersion: string,
  embeddedFontFamilies: ReadonlySet<string> = new Set(),
) {
  const context: ChapterHtmlContext = {
    bookId, chapterIdByTarget, documentPath, embeddedFontFamilies, resourceVersion,
    styleScope: bookStyleScopeId(documentPath, markup),
  };
  const document = preserveOrderXmlParser.parse(markup) as OrderedXmlNode[];
  const htmlNode = findTagNode(document, 'html', ignoredTags);
  const bodyNode = findTagNode(document, 'body', ignoredTags);
  const bodyNodes = bodyNode ? getOrderedNodeChildren(bodyNode, 'body') : document;
  const ancestors: EpubStyledElement[] = [
    htmlNode ? toStyledElement(htmlNode, 'html') : {attributes: {}, tagName: 'html'},
    ...(bodyNode ? [toStyledElement(bodyNode, 'body')] : []),
  ];
  const paragraphs = collectParagraphHtml(context, bodyNodes, ancestors);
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
  context: ChapterHtmlContext,
  nodes: OrderedXmlNode[],
  ancestors: EpubStyledElement[],
) {
  const paragraphs: string[] = [];
  let inlineBuffer = '';

  const flushInlineBuffer = () => {
    if (hasRenderableHtml(inlineBuffer)) {
      paragraphs.push(toReaderParagraph(context, ancestors, null, inlineBuffer.trim()));
    }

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
      const html = `${inlinePrefix}${renderNodeAnchorTargets(node)}${renderStyledInlineNodes(
        context,
        getOrderedNodeChildren(node, tagName),
      )}`.trim();

      if (hasRenderableHtml(html)) {
        const paragraph = toReaderParagraph(context, ancestors, toStyledElement(node, tagName), html);
        paragraphs.push(paragraphHeadingTags.has(tagName) ? renderReaderHeadingBlock(tagName, paragraph) : paragraph);
      }

      continue;
    }

    if (containerTags.has(tagName)) {
      const inlinePrefix = `${takeAnchorOnlyInlineBuffer()}${renderNodeAnchorTargets(node)}`;

      flushInlineBuffer();
      const nestedParagraphs = collectParagraphHtml(
        context,
        getOrderedNodeChildren(node, tagName),
        [...ancestors, toStyledElement(node, tagName)],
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

    inlineBuffer += renderStyledInlineNodes(context, [node]);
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

function toReaderParagraph(
  context: ChapterHtmlContext,
  ancestors: EpubStyledElement[],
  block: EpubStyledElement | null,
  html: string,
) {
  // Illustration-only paragraphs keep Koyomi's image layout so pagination can size them.
  return isStandaloneBlockImageHtml(html)
    ? html
    : wrapStyledBlock(ancestors, block, html, context.embeddedFontFamilies, context.styleScope);
}

function isStandaloneBlockImageHtml(html: string) {
  return /<img\b[^>]*\bclass="[^"]*\breader-image-block\b/i.test(html)
    && stripMarkupToText(html).length === 0;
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

function renderTextNode(value: string) {
  const normalizedValue = value
    .replace(/\r/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\u00a0/g, ' ');

  return escapeHtml(normalizedValue);
}

function hasRenderableHtml(value: string) {
  return stripMarkupToText(value).length > 0 || /<(?:br|img)\b/i.test(value);
}

function isAnchorOnlyHtml(value: string) {
  return value.length > 0 && stripReaderAnchorTargets(value).trim().length === 0;
}

function stripReaderAnchorTargets(value: string) {
  return value.replace(/<span\b[^>]*class="reader-anchor-target"[^>]*><\/span>/g, '');
}
