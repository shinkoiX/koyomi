import {XMLParser} from 'fast-xml-parser';

import {isStandaloneBlockImageParagraph} from '@/features/reader/models/readerPageHtml';

import {isExternalEpubHref, resolveEpubHref, splitEpubHref} from './epubPath';
import {renderBookStyleAttributes, wrapStyledBlock, type EpubStyledElement} from '@shared/epubBookStyles/epubStyledMarkup.js';
import {bookStyleScopeId} from '@shared/epubBookStyles/epubBookStyleIdentity.js';
import type {OrderedEpubXmlNode} from './epubXml';

const orderedXmlParser = new XMLParser({
  ignoreAttributes: false,
  preserveOrder: true,
  trimValues: false,
});

const paragraphTags = new Set(['p', 'blockquote', 'pre', 'li', 'figcaption', 'dt', 'dd', 'caption', 'td', 'th']);
const headingTags = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const containerTags = new Set([
  'html', 'body', 'section', 'article', 'div', 'main', 'aside', 'nav',
  'ol', 'ul', 'table', 'tbody', 'thead', 'tfoot', 'tr', 'figure',
]);
const inlineTags = new Set([
  'ruby', 'rb', 'rt', 'rp', 'span', 'em', 'strong', 'b', 'i', 'u',
  'small', 'sup', 'sub', 'cite', 'code', 'mark', 's', 'del', 'ins',
  'kbd', 'samp', 'var', 'br', 'wbr',
]);
const ignoredTags = new Set(['script', 'style', 'math', 'iframe', 'object']);

export function extractBrowserEpubChapterTitle(markup: string) {
  const titleMatch = markup.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const headingMatch = markup.match(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/i);
  return stripMarkup(titleMatch?.[1] ?? headingMatch?.[1] ?? '');
}

interface BrowserEpubChapterRenderInput {
  chapterIdByTarget: Map<string, string>;
  documentPath: string;
  embeddedFontFamilies?: ReadonlySet<string>;
  markup: string;
  resourceUrls: Map<string, string>;
}

interface RenderContext extends BrowserEpubChapterRenderInput {
  fonts: ReadonlySet<string>;
  styleScope: string;
}

// Splits a spine document into reader paragraphs. Each paragraph keeps the book's markup and its
// ancestor chain (see shared/epubBookStyles) so the scoped book stylesheet applies.
export function renderBrowserEpubChapterParagraphs(input: BrowserEpubChapterRenderInput) {
  const context: RenderContext = {
    ...input, fonts: input.embeddedFontFamilies ?? new Set(),
    styleScope: bookStyleScopeId(input.documentPath, input.markup),
  };
  const document = orderedXmlParser.parse(input.markup) as OrderedEpubXmlNode[];
  const htmlNode = findNode(document, 'html');
  const body = findNode(document, 'body');
  const bodyNodes = body ? getChildren(body, 'body') : document;
  const ancestors: EpubStyledElement[] = [
    {attributes: htmlNode ? getAttributes(htmlNode) : {}, tagName: 'html'},
    ...(body ? [{attributes: getAttributes(body), tagName: 'body'}] : []),
  ];
  const paragraphs = collectParagraphs(bodyNodes, context, ancestors);
  const bodyAnchors = body ? renderAnchorTargets(getAttributes(body)) : '';

  if (bodyAnchors) {
    if (paragraphs.length > 0) {
      paragraphs[0] = `${bodyAnchors}${paragraphs[0]}`;
    } else {
      paragraphs.push(bodyAnchors);
    }
  }

  return paragraphs;
}

function collectParagraphs(
  nodes: OrderedEpubXmlNode[],
  context: RenderContext,
  ancestors: EpubStyledElement[],
) {
  const paragraphs: string[] = [];
  let inlineBuffer = '';

  const flushInline = () => {
    if (hasRenderableHtml(inlineBuffer)) {
      paragraphs.push(toReaderParagraph(inlineBuffer.trim(), ancestors, null, context));
    }
    inlineBuffer = '';
  };

  for (const node of nodes) {
    const tagName = getTagName(node);

    if (!tagName || ignoredTags.has(tagName)) {
      continue;
    }

    if (tagName === '#text') {
      inlineBuffer += renderText(String(node['#text'] ?? ''));
      continue;
    }

    if (tagName === 'br') {
      inlineBuffer += '<br />';
      continue;
    }

    if (paragraphTags.has(tagName) || headingTags.has(tagName)) {
      const anchorPrefix = takeAnchorOnlyBuffer();
      flushInline();
      const attributes = getAttributes(node);
      const html = `${anchorPrefix}${renderAnchorTargets(attributes)}${renderInlineNodes(
        getChildren(node, tagName),
        context,
      )}`.trim();

      if (hasRenderableHtml(html)) {
        const paragraph = toReaderParagraph(html, ancestors, {attributes, tagName}, context);
        paragraphs.push(headingTags.has(tagName)
          ? `<span class="reader-heading-source" data-reader-heading-level="${tagName.slice(1)}">${paragraph}</span>`
          : paragraph);
      }
      continue;
    }

    if (containerTags.has(tagName)) {
      const attributes = getAttributes(node);
      const anchorPrefix = `${takeAnchorOnlyBuffer()}${renderAnchorTargets(attributes)}`;
      flushInline();
      const nested = collectParagraphs(getChildren(node, tagName), context, [...ancestors, {attributes, tagName}]);

      if (anchorPrefix) {
        if (nested.length > 0) {
          nested[0] = `${anchorPrefix}${nested[0]}`;
        } else {
          paragraphs.push(anchorPrefix);
        }
      }

      paragraphs.push(...nested);
      continue;
    }

    inlineBuffer += renderInlineNode(node, context);
  }

  flushInline();
  return paragraphs;

  function takeAnchorOnlyBuffer() {
    if (!inlineBuffer || stripMarkup(inlineBuffer)) {
      return '';
    }
    const prefix = inlineBuffer;
    inlineBuffer = '';
    return prefix;
  }
}

function toReaderParagraph(
  html: string,
  ancestors: EpubStyledElement[],
  block: EpubStyledElement | null,
  context: RenderContext,
) {
  // Illustration-only paragraphs keep Koyomi's image layout so pagination can size them.
  return isStandaloneBlockImageParagraph(html)
    ? html
    : wrapStyledBlock(ancestors, block, html, context.fonts, context.styleScope);
}

function renderInlineNodes(nodes: OrderedEpubXmlNode[], context: RenderContext) {
  return nodes.map((node) => renderInlineNode(node, context)).join('');
}

// Inline content keeps the book's classes, original tag names, and the allowed part of inline
// styles so the scoped book stylesheet can match it.
function renderInlineNode(node: OrderedEpubXmlNode, context: RenderContext): string {
  const tagName = getTagName(node);

  if (!tagName || ignoredTags.has(tagName)) {
    return '';
  }
  if (tagName === '#text') {
    return renderText(String(node['#text'] ?? ''));
  }
  if (tagName === 'br') {
    return '<br />';
  }

  const attributes = getAttributes(node);
  const children = renderInlineNodes(getChildren(node, tagName), context);
  const element = {attributes, tagName};
  // Empty elements get no wrapper, so anchor-only content (such as <a id="p1"/>) still attaches
  // to the next paragraph instead of becoming markup of its own.
  const wrapChildren = () => children
    ? `<span${renderBookStyleAttributes(element, context.fonts)}>${children}</span>`
    : '';

  if (tagName === 'img' || tagName === 'image') {
    const rawSource = firstString(attributes['@_src'], attributes['@_href'], attributes['@_xlink:href']);

    if (!rawSource || isExternalEpubHref(rawSource)) {
      return '';
    }

    const sourcePath = resolveEpubHref(context.documentPath, rawSource);
    const source = context.resourceUrls.get(sourcePath);

    if (!source) {
      return '';
    }

    const alt = firstString(attributes['@_alt'], attributes['@_title']) ?? '';
    const originalClass = firstString(attributes['@_class']) ?? '';
    const imageClass = originalClass.split(/\s+/).includes('gaiji')
      ? 'reader-image-inline'
      : 'reader-image-block';
    return `<img src="${escapeAttribute(source)}" alt="${escapeAttribute(alt)}"${renderBookStyleAttributes(element, context.fonts, [imageClass], context.styleScope)} />`;
  }

  if (tagName === 'a') {
    return renderAnchor(attributes, wrapChildren(), context);
  }

  if (inlineTags.has(tagName)) {
    const anchors = renderAnchorTargets(attributes);

    if (tagName === 'wbr') {
      return `${anchors}<wbr />`;
    }

    return `${anchors}<${tagName}${renderBookStyleAttributes(element, context.fonts)}>${children}</${tagName}>`;
  }

  return `${renderAnchorTargets(attributes)}${wrapChildren()}`;
}

function renderAnchor(
  attributes: Record<string, unknown>,
  children: string,
  context: RenderContext,
) {
  const anchors = renderAnchorTargets(attributes);
  const rawHref = firstString(attributes['@_href'], attributes['@_xlink:href']);

  if (!rawHref) {
    return `${anchors}${children}`;
  }

  if (/^(?:https?:|mailto:|tel:)/i.test(rawHref)) {
    return `${anchors}<a href="${escapeAttribute(rawHref)}" target="_blank" rel="noreferrer noopener">${children}</a>`;
  }

  if (isExternalEpubHref(rawHref)) {
    return `${anchors}${children}`;
  }

  const {fragment, path} = splitEpubHref(rawHref);
  const targetPath = path ? resolveEpubHref(context.documentPath, path) : context.documentPath;
  const chapterId = context.chapterIdByTarget.get(buildTargetKey(targetPath, fragment))
    ?? context.chapterIdByTarget.get(buildTargetKey(targetPath));

  if (!chapterId) {
    return `${anchors}${children}`;
  }

  return [
    anchors,
    `<a href="${escapeAttribute(fragment ? `#${fragment}` : '#')}" class="reader-link"`,
    ` data-reader-target-chapter="${escapeAttribute(chapterId)}"`,
    fragment ? ` data-reader-target-fragment="${escapeAttribute(fragment)}"` : '',
    `>${children}</a>`,
  ].join('');
}

export function buildBrowserEpubTargetKey(documentPath: string, fragment?: string) {
  return buildTargetKey(documentPath, fragment);
}

function buildTargetKey(documentPath: string, fragment?: string) {
  return fragment ? `${documentPath}#${fragment}` : documentPath;
}

function renderAnchorTargets(attributes: Record<string, unknown>) {
  const names = Array.from(new Set([
    firstString(attributes['@_id']) ?? '',
    firstString(attributes['@_name']) ?? '',
  ].filter(Boolean)));
  return names
    .map((name) => `<span id="${escapeAttribute(name)}" class="reader-anchor-target"></span>`)
    .join('');
}

function findNode(nodes: OrderedEpubXmlNode[], target: string): OrderedEpubXmlNode | null {
  for (const node of nodes) {
    const tagName = getTagName(node);

    if (!tagName || ignoredTags.has(tagName)) {
      continue;
    }
    if (tagName === target) {
      return node;
    }

    const nested = findNode(getChildren(node, tagName), target);

    if (nested) {
      return nested;
    }
  }
  return null;
}

function getTagName(node: OrderedEpubXmlNode) {
  const rawName = Object.keys(node).find((key) => key !== ':@') ?? null;
  return rawName?.split(':').at(-1)?.toLowerCase() ?? null;
}

function getChildren(node: OrderedEpubXmlNode, tagName: string) {
  const originalName = Object.keys(node).find((key) => key.split(':').at(-1)?.toLowerCase() === tagName);
  const value = originalName ? node[originalName] : undefined;
  return Array.isArray(value) ? value as OrderedEpubXmlNode[] : [];
}

function getAttributes(node: OrderedEpubXmlNode) {
  const attributes = node[':@'];
  return typeof attributes === 'object' && attributes !== null && !Array.isArray(attributes)
    ? attributes as Record<string, unknown>
    : {};
}

function firstString(...values: unknown[]) {
  return values.find((value): value is string => typeof value === 'string' && value.length > 0);
}

function renderText(value: string) {
  return escapeHtml(value.replace(/\r/g, '').replace(/\s+/g, ' ').replace(/\u00a0/g, ' '));
}

function hasRenderableHtml(value: string) {
  return stripMarkup(value).length > 0 || /<(?:br|img)\b/i.test(value);
}

function stripMarkup(value: string) {
  return decodeEntities(value.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function decodeEntities(value: string) {
  const entities: Record<string, string> = {
    amp: '&',
    apos: "'",
    gt: '>',
    lt: '<',
    nbsp: ' ',
    quot: '"',
  };
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity.startsWith('#x')) {
      return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    }
    if (entity.startsWith('#')) {
      return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    }
    return entities[entity.toLowerCase()] ?? match;
  });
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttribute(value: string) {
  return escapeHtml(value).replace(/`/g, '&#96;');
}
