import {
  bookStyleAncestorClassName,
  bookStyleBlockClassName,
  bookStyleRootClassName,
  bookStyleTagAttribute,
} from './epubBookStyleMarkup.js';
import {sanitizeBookInlineStyle} from './epubBookStylePolicy.js';

export interface EpubStyledElement {
  attributes: Record<string, unknown>;
  tagName: string;
}

// Attributes that let the book's (scoped) stylesheet match an element: its classes, original tag
// name, and the allowed part of its inline style.
export function renderBookStyleAttributes(
  element: EpubStyledElement,
  embeddedFontFamilies: ReadonlySet<string>,
  extraClassNames: string[] = [],
) {
  const classNames = [...extraClassNames, ...readClassNames(element.attributes)];
  const rawStyle = element.attributes['@_style'];
  const style = typeof rawStyle === 'string'
    ? sanitizeBookInlineStyle(rawStyle, embeddedFontFamilies)
    : '';

  return [
    classNames.length > 0 ? ` class="${escapeStyledAttribute(classNames.join(' '))}"` : '',
    ` ${bookStyleTagAttribute}="${escapeStyledAttribute(element.tagName)}"`,
    style ? ` style="${escapeStyledAttribute(style)}"` : '',
  ].join('');
}

export function readClassNames(attributes: Record<string, unknown>) {
  const value = attributes['@_class'];
  return typeof value === 'string' ? value.split(/\s+/).filter(Boolean) : [];
}

// Nests a block inside copies of its ancestors. Ancestors use display: contents, so they add no
// boxes but still pass inherited styles down and satisfy descendant selectors.
export function wrapStyledBlock(
  ancestors: EpubStyledElement[],
  block: EpubStyledElement | null,
  innerHtml: string,
  embeddedFontFamilies: ReadonlySet<string>,
) {
  const opening = ancestors.map((ancestor, index) => `<span${renderBookStyleAttributes(
    ancestor,
    embeddedFontFamilies,
    index === 0 ? [bookStyleRootClassName, bookStyleAncestorClassName] : [bookStyleAncestorClassName],
  )}>`).join('');
  const blockHtml = block
    ? `<span${renderBookStyleAttributes(block, embeddedFontFamilies, [bookStyleBlockClassName])}>${innerHtml}</span>`
    : `<span class="${bookStyleBlockClassName}">${innerHtml}</span>`;

  return `${opening}${blockHtml}${'</span>'.repeat(ancestors.length)}`;
}

function escapeStyledAttribute(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/`/g, '&#96;');
}
