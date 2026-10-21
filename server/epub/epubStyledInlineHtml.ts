import {renderBookStyleAttributes, type EpubStyledElement} from '../../shared/epubBookStyles/epubStyledMarkup.js';

import {ignoredTags, inlineTags} from './epubChapterTags.js';
import {getOrderedNodeAttributes, getOrderedNodeChildren, getOrderedNodeTagName} from './epubHtmlNodeUtils.js';
import type {OrderedXmlNode} from './epubReaderTypes.js';
import {renderAnchorNode, renderImageNode, renderNodeAnchorTargets} from './readerHtmlLinks.js';
import {escapeHtml} from './epubXmlUtils.js';

export interface ChapterHtmlContext {
  bookId: string;
  chapterIdByTarget: Map<string, string>;
  documentPath: string;
  embeddedFontFamilies: ReadonlySet<string>;
  resourceVersion: string;
  styleScope: string;
}

// Inline content of a reader paragraph, keeping the book's classes, original tag names, and the
// allowed part of inline styles so the scoped book stylesheet can match them.
export function renderStyledInlineNodes(context: ChapterHtmlContext, nodes: OrderedXmlNode[]): string {
  return nodes.map((node) => renderStyledInlineNode(context, node)).join('');
}

export function toStyledElement(node: OrderedXmlNode, tagName: string): EpubStyledElement {
  return {attributes: getOrderedNodeAttributes(node), tagName: localTagName(tagName)};
}

function renderStyledInlineNode(context: ChapterHtmlContext, node: OrderedXmlNode): string {
  const tagName = getOrderedNodeTagName(node);

  if (!tagName || ignoredTags.has(tagName)) {
    return '';
  }

  if (tagName === '#text') {
    return renderStyledText(String(node['#text'] ?? ''));
  }

  if (tagName === 'br') {
    return '<br />';
  }

  const element = toStyledElement(node, tagName);
  const children = renderStyledInlineNodes(context, getOrderedNodeChildren(node, tagName));
  const attributes = (extraClassNames: string[] = []) =>
    renderBookStyleAttributes(element, context.embeddedFontFamilies, extraClassNames,
      tagName === 'img' || tagName === 'image' ? context.styleScope : undefined);
  // Empty elements get no wrapper, so anchor-only content (such as <a id="p1"/>) still attaches
  // to the next paragraph instead of becoming markup of its own.
  const wrapChildren = () => children ? `<span${attributes()}>${children}</span>` : '';

  if (tagName === 'img' || tagName === 'image') {
    return addBookStyleAttributesToImage(
      renderImageNode(context.bookId, context.documentPath, node, context.resourceVersion),
      attributes,
    );
  }

  if (tagName === 'a') {
    return renderAnchorNode(context.documentPath, node, wrapChildren(), context.chapterIdByTarget);
  }

  if (inlineTags.has(tagName)) {
    if (tagName === 'wbr') {
      return '<wbr />';
    }

    return `${renderNodeAnchorTargets(node)}<${tagName}${attributes()}>${children}</${tagName}>`;
  }

  return `${renderNodeAnchorTargets(node)}${wrapChildren()}`;
}

function addBookStyleAttributesToImage(imageHtml: string, attributes: (extraClassNames: string[]) => string) {
  if (!imageHtml) {
    return imageHtml;
  }

  const readerClassNames = /\sclass="([^"]*)"/.exec(imageHtml)?.[1]?.split(/\s+/).filter(Boolean) ?? [];
  return imageHtml
    .replace(/\sclass="[^"]*"/, '')
    .replace(/\s*\/>$/, `${attributes(readerClassNames)} />`);
}

function renderStyledText(value: string) {
  return escapeHtml(value.replace(/\r/g, '').replace(/\s+/g, ' ').replace(/\u00a0/g, ' '));
}

function localTagName(tagName: string) {
  return tagName.split(':').at(-1)?.toLowerCase() ?? tagName;
}
