import {parse, stringify, SelectorType, type Selector} from 'css-what';
import {list} from 'postcss';

import {bookAttributeName, bookDocumentSelector} from './epubBookStyleIdentity.js';

const unsupportedPseudos = new Set([
  'first-child', 'last-child', 'only-child', 'nth-child', 'nth-last-child',
  'first-of-type', 'last-of-type', 'only-of-type', 'nth-of-type', 'nth-last-of-type',
  'empty', 'hover', 'active', 'focus', 'focus-visible', 'focus-within', 'visited', 'target',
]);
const unsupportedCombinators: ReadonlySet<SelectorType> = new Set([
  SelectorType.Adjacent, SelectorType.Sibling, SelectorType.Parent, SelectorType.ColumnCombinator,
]);

// Separate rules keep a selector unsupported by the browser from invalidating its neighbors.
export function scopeBookSelectors(selectorText: string, documentScope: string, ancestors?: 'only' | 'exclude') {
  const document = bookDocumentSelector(documentScope);
  const guard = `:where(${document}, ${document} *)`
    + (ancestors === 'only' ? ':where(.reader-epub-ancestor)'
      : ancestors === 'exclude' ? ':where(:not(.reader-epub-ancestor))' : '');
  return list.comma(selectorText).flatMap((selector) => {
    try {
      const rewritten = rewriteTokens(parse(selector)[0]);
      if (rewritten === null) return [];
      const pseudoElement = rewritten.findIndex((part) => part.startsWith('::'));
      rewritten.splice(pseudoElement < 0 ? rewritten.length : pseudoElement, 0, guard);
      return [`:where(.reader-content) ${rewritten.join('')}`];
    } catch {
      // EPUB selectors are external input; keep valid neighboring selectors when parsing fails.
      return [];
    }
  });
}

export function rewriteBookSelector(selector: string) {
  try {
    return rewriteTokens(parse(selector)[0])?.join('') ?? null;
  } catch {
    return null;
  }
}

function rewriteTokens(tokens: Selector[]): string[] | null {
  const parts: string[] = [];
  for (const token of tokens) {
    if (unsupportedCombinators.has(token.type)) return null;
    if (token.type === SelectorType.Tag) {
      // The always-false branch contributes exactly one type selector's specificity.
      parts.push(`:is(:where([data-epub-tag="${escapeValue(token.name.toLowerCase())}"]), span:not(*))`);
    } else if (token.type === SelectorType.Attribute) {
      const rewritten = {...token, name: bookAttributeName(token.name, token.namespace), namespace: null};
      const attribute = stringify([[{...rewritten, ignoreCase: token.ignoreCase === 'quirks' ? null : token.ignoreCase}]]);
      parts.push(token.name === 'id' && token.ignoreCase === 'quirks'
        ? `:is(:where(${attribute}), #_:not(*))`
        : token.name === 'class' && token.namespace === null ? stringify([[token]]) : attribute);
    } else if (token.type === SelectorType.Pseudo) {
      if (unsupportedPseudos.has(token.name)) return null;
      if (token.name === 'root') {
        parts.push('[data-epub-tag="html"]');
      } else if (Array.isArray(token.data)) {
        const nested = token.data.map(rewriteTokens);
        if (nested.some((part) => part === null)) return null;
        parts.push(`:${token.name}(${nested.map((part) => part!.join('')).join(', ')})`);
      } else {
        parts.push(stringify([[token]]));
      }
    } else {
      parts.push(stringify([[token]]));
    }
  }
  return parts;
}

function escapeValue(value: string) {
  return value.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
}
