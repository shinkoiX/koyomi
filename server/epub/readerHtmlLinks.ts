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
  const imageDimensions = readImageDimensions(attributes);

  return [
    `<img src="${escapeHtml(source)}" alt="${alt}"`,
    imageDimensions
      ? ` width="${imageDimensions.width}" height="${imageDimensions.height}"`
      : '',
    imageClassName ? ` class="${imageClassName}"` : '',
    ' />',
  ].join('');
}

export function renderAnchorNode(
  documentPath: string,
  node: OrderedXmlNode,
  renderedChildren: string,
  chapterIdByTarget: Map<string, string>,
) {
  const attributes = getOrderedNodeAttributes(node);
  const rawHref = firstString(attributes['@_href'], attributes['@_xlink:href']);
  const anchorTargets = renderNodeAnchorTargets(node);

  if (!rawHref) {
    return `${anchorTargets}${renderedChildren}`;
  }

  const linkAttributes = buildReaderLinkAttributes(documentPath, rawHref, chapterIdByTarget);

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
  chapterIdByTarget: Map<string, string>,
) {
  if (isExternalHref(rawHref)) {
    return ` href="${escapeHtmlAttribute(rawHref)}" target="_blank" rel="noreferrer noopener"`;
  }

  const target = resolveReaderHrefTarget(documentPath, rawHref, chapterIdByTarget);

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
  chapterIdByTarget: Map<string, string>,
) {
  const [hrefPath, hrefFragment] = splitHrefFragment(rawHref);
  const documentTargetPath = stripFragment(documentPath);

  if (!hrefPath) {
    return {
      chapterId: findTargetChapterId(chapterIdByTarget, documentTargetPath, hrefFragment),
      fragment: hrefFragment,
    };
  }

  const targetPath = stripFragment(resolveZipHref(path.posix.dirname(documentPath), hrefPath));
  const targetChapterId = findTargetChapterId(chapterIdByTarget, targetPath, hrefFragment);

  if (!targetChapterId) {
    return null;
  }

  return {
    chapterId: targetChapterId,
    fragment: hrefFragment,
  };
}

export function buildReaderTargetKey(documentPath: string, fragment?: string) {
  const normalizedPath = stripFragment(documentPath);
  return fragment ? `${normalizedPath}#${fragment}` : normalizedPath;
}

function findTargetChapterId(chapterIdByTarget: Map<string, string>, targetPath: string, fragment: string) {
  return chapterIdByTarget.get(buildReaderTargetKey(targetPath, fragment))
    ?? chapterIdByTarget.get(buildReaderTargetKey(targetPath))
    ?? '';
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

export function buildReaderResourceUrl(bookId: string, resourcePath: string, resourceVersion: string) {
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

function readImageDimensions(attributes: Record<string, unknown>) {
  const width = readPositiveInteger(attributes['@_width']);
  const height = readPositiveInteger(attributes['@_height']);
  return width !== null && height !== null ? {height, width} : null;
}

function readPositiveInteger(value: unknown) {
  const normalizedValue = typeof value === 'number' ? String(value) : value;

  if (typeof normalizedValue !== 'string' || !/^[1-9]\d*$/.test(normalizedValue)) {
    return null;
  }

  return Number(normalizedValue);
}

function isExternalHref(value: string) {
  return /^(https?:|mailto:|tel:)/i.test(value);
}
