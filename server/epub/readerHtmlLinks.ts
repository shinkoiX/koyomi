import path from 'node:path';

import type {OrderedXmlNode} from './epubReaderTypes.js';
import {
  escapeHtml,
  escapeHtmlAttribute,
  firstString,
  resolveZipHref,
  safeDecodeUri,
  safeDecodeUriComponent,
  stripFragment,
} from './epubXmlUtils.js';
import {getOrderedNodeAttributes} from './epubHtmlNodeUtils.js';

export function renderImageNode(
  bookId: string,
  documentPath: string,
  node: OrderedXmlNode,
  resourceVersion: string,
) {
  const attributes = getOrderedNodeAttributes(node);
  const rawSource = firstString(attributes['@_src'], attributes['@_href'], attributes['@_xlink:href']);

  if (!rawSource) {
    return '';
  }

  const resourcePath = stripFragment(resolveZipHref(path.posix.dirname(documentPath), rawSource));
  const source = buildReaderResourceUrl(bookId, resourcePath, resourceVersion);
  const alt = escapeHtml(firstString(attributes['@_alt'], attributes['@_title']) ?? '');
  const originalClassName = firstString(attributes['@_class']) ?? '';
  const imageClassName = getReaderImageClassName(originalClassName);

  return `<img src="${escapeHtml(source)}" alt="${alt}"${imageClassName ? ` class="${imageClassName}"` : ''} />`;
}

export function renderAnchorNode(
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

export function renderNodeAnchorTargets(node: OrderedXmlNode) {
  return renderAnchorTargets(getOrderedNodeAttributes(node));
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

function buildReaderResourceUrl(bookId: string, resourcePath: string, resourceVersion: string) {
  const searchParams = new URLSearchParams({path: resourcePath, v: resourceVersion});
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
