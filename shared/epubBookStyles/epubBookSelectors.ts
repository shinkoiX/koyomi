import {bookStyleScopeSelector, bookStyleTagAttribute} from './epubBookStyleMarkup.js';

// Styled paragraphs repeat their ancestors for every block, so selectors that depend on sibling
// position would match every paragraph. Those selectors are dropped instead of misapplied.
const unsupportedPseudoClassPattern = /:(?:first-child|last-child|only-child|nth-child|nth-last-child|first-of-type|last-of-type|only-of-type|nth-of-type|nth-last-of-type|empty|hover|active|focus|focus-visible|focus-within|visited|target)\b/i;

export function scopeBookSelectorList(selectorText: string, scope = bookStyleScopeSelector) {
  const scoped = splitTopLevel(selectorText, ',')
    .map((selector) => selector.trim())
    .filter(Boolean)
    .flatMap((selector) => {
      const rewritten = rewriteBookSelector(selector);
      return rewritten ? [`${scope} ${rewritten}`] : [];
    });

  return scoped.length > 0 ? scoped.join(', ') : null;
}

export function rewriteBookSelector(selector: string) {
  if (unsupportedPseudoClassPattern.test(selector) || hasSiblingCombinator(selector)) {
    return null;
  }

  let result = '';
  let index = 0;
  let atCompoundStart = true;
  let bracketDepth = 0;
  let quote = '';

  while (index < selector.length) {
    const character = selector[index];

    if (quote) {
      result += character;
      quote = character === quote ? '' : quote;
      index += 1;
      continue;
    }

    if (character === '"' || character === "'") {
      quote = character;
    } else if (character === '[') {
      bracketDepth += 1;
    } else if (character === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1);
    }

    if (bracketDepth === 0 && atCompoundStart) {
      const typeMatch = /^(?:([a-z_][\w-]*|\*)\|)?([a-z_][\w-]*)/i.exec(selector.slice(index));

      if (typeMatch) {
        result += `[${bookStyleTagAttribute}="${typeMatch[2].toLowerCase()}"]`;
        index += typeMatch[0].length;
        atCompoundStart = false;
        continue;
      }

      if (selector.startsWith(':root', index)) {
        result += `[${bookStyleTagAttribute}="html"]`;
        index += ':root'.length;
        atCompoundStart = false;
        continue;
      }
    }

    result += character;
    index += 1;

    if (bracketDepth === 0 && character !== '[') {
      atCompoundStart = /[\s>(,]/.test(character);
    }
  }

  return result.trim() || null;
}

function hasSiblingCombinator(selector: string) {
  let bracketDepth = 0;
  let quote = '';

  for (const character of selector) {
    if (quote) {
      quote = character === quote ? '' : quote;
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === '[') {
      bracketDepth += 1;
    } else if (character === ']') {
      bracketDepth -= 1;
    } else if (bracketDepth === 0 && (character === '+' || character === '~')) {
      return true;
    }
  }

  return false;
}

function splitTopLevel(value: string, separator: string) {
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let current = '';

  for (const character of value) {
    if (quote) {
      quote = character === quote ? '' : quote;
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === '(' || character === '[') {
      depth += 1;
    } else if (character === ')' || character === ']') {
      depth = Math.max(0, depth - 1);
    } else if (character === separator && depth === 0) {
      parts.push(current);
      current = '';
      continue;
    }

    current += character;
  }

  parts.push(current);
  return parts;
}
