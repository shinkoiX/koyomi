export interface BookStyleDeclaration {
  important: boolean;
  property: string;
  value: string;
}

// Text presentation the book may control inside the Koyomi reader. Shorthands are listed for the
// server, which reads declarations as written; browsers expand them into longhands first.
const textProperties = new Set([
  'font-feature-settings', 'font-kerning', 'font-language-override', 'font-optical-sizing',
  'font-stretch', 'font-style', 'font-synthesis', 'font-variant', 'font-variant-alternates',
  'font-variant-caps', 'font-variant-east-asian', 'font-variant-ligatures', 'font-variant-numeric',
  'font-variant-position', 'font-variation-settings', 'font-weight', 'hyphens', 'line-break',
  'list-style-position', 'list-style-type', 'overflow-wrap', 'ruby-align', 'ruby-position',
  'text-align', 'text-align-last', 'text-combine-upright', 'text-decoration-line',
  'text-decoration-skip-ink', 'text-decoration-style', 'text-decoration-thickness',
  'text-emphasis', 'text-emphasis-color', 'text-emphasis-position', 'text-emphasis-style', 'text-justify', 'text-orientation',
  'text-decoration', 'text-shadow', 'text-transform', 'text-underline-offset', 'text-underline-position',
  'unicode-bidi', 'vertical-align', 'white-space', 'word-break', 'word-spacing', 'word-wrap',
  'content', 'quotes',
]);

// Box and size properties are kept only with font-relative or percentage lengths, so a book
// cannot pin blocks to its own page size.
const relativeLengthPropertyPattern = /^(?:margin|padding|width|height|min-width|min-height|max-width|max-height|text-indent|font-size)(?:-(?:top|right|bottom|left|block|inline|block-start|block-end|inline-start|inline-end))?$/;
const borderPropertyPattern = /^border(?:-(?:top|right|bottom|left|block|inline|block-start|block-end|inline-start|inline-end))?-(?:style|width)$/;
const allowedDisplayValues = new Set(['block', 'inline', 'inline-block', 'list-item', 'none', 'ruby', 'ruby-base', 'ruby-text']);
// Zero is unitless in effect, so `0px` (how browsers serialize `0`) is not treated as absolute.
const absoluteLengthPattern = /(?:^|[^\w.])-?(?=\d*\.?\d*[1-9])\d*\.?\d+(?:px|pt|pc|cm|mm|in|q|vw|vh|vmin|vmax|vi|vb|svh|lvh|dvh|svw|lvw|dvw)\b/i;
const absoluteFontSizeKeywords = /^(?:xx-small|x-small|small|medium|large|x-large|xx-large|xxx-large)$/i;
const unsafeValuePattern = /(?:expression|image-set|url|var|env)\s*\(/i;

export function sanitizeBookStyleDeclaration(
  declaration: BookStyleDeclaration,
  embeddedFontFamilies: ReadonlySet<string> = new Set(),
): BookStyleDeclaration | null {
  const property = declaration.property.trim().toLowerCase();
  const value = declaration.value.trim();

  if (!property || !value || unsafeValuePattern.test(value)) {
    return null;
  }

  const keep = () => ({important: declaration.important, property, value});

  if (textProperties.has(property)) {
    return keep();
  }

  if (property === 'display') {
    return allowedDisplayValues.has(value.toLowerCase()) ? keep() : null;
  }

  if (property === 'font-family') {
    return referencesEmbeddedFont(value, embeddedFontFamilies) ? keep() : null;
  }

  if (property === 'font-size' && absoluteFontSizeKeywords.test(value)) {
    return null;
  }

  if (relativeLengthPropertyPattern.test(property) || borderPropertyPattern.test(property)) {
    return absoluteLengthPattern.test(value) ? null : keep();
  }

  return null;
}

export function parseBookInlineStyle(style: string): BookStyleDeclaration[] {
  return splitDeclarations(style).flatMap((part) => {
    const separator = part.indexOf(':');

    if (separator <= 0) {
      return [];
    }

    const rawValue = part.slice(separator + 1).trim();
    const important = /!\s*important\s*$/i.test(rawValue);

    return [{
      important,
      property: normalizeEpubPropertyName(part.slice(0, separator).trim().toLowerCase()),
      value: rawValue.replace(/!\s*important\s*$/i, '').trim(),
    }];
  });
}

export function sanitizeBookInlineStyle(style: string, embeddedFontFamilies?: ReadonlySet<string>) {
  return serializeBookStyleDeclarations(parseBookInlineStyle(style).flatMap((declaration) => {
    const sanitized = sanitizeBookStyleDeclaration(normalizeEpubDeclarationValue(declaration), embeddedFontFamilies);
    return sanitized ? [sanitized] : [];
  }));
}

export function serializeBookStyleDeclarations(declarations: BookStyleDeclaration[]) {
  return declarations
    .map(({important, property, value}) => `${property}: ${value}${important ? ' !important' : ''}`)
    .join('; ');
}

const epubPropertyAliases = new Map([
  ['-epub-hyphens', 'hyphens'],
  ['-epub-line-break', 'line-break'],
  ['-epub-text-align-last', 'text-align-last'],
  ['-epub-text-combine', 'text-combine-upright'],
  ['-epub-text-combine-horizontal', 'text-combine-upright'],
  ['-epub-text-emphasis', 'text-emphasis'],
  ['-epub-text-emphasis-color', 'text-emphasis-color'],
  ['-epub-text-emphasis-position', 'text-emphasis-position'],
  ['-epub-text-emphasis-style', 'text-emphasis-style'],
  ['-epub-text-orientation', 'text-orientation'],
  ['-epub-text-underline-position', 'text-underline-position'],
  ['-epub-word-break', 'word-break'],
  ['-epub-writing-mode', 'writing-mode'],
  ['-webkit-text-combine', 'text-combine-upright'],
  ['-webkit-text-emphasis-style', 'text-emphasis-style'],
  ['-webkit-text-emphasis-position', 'text-emphasis-position'],
  ['-webkit-text-orientation', 'text-orientation'],
]);

// Renames EPUB- and WebKit-prefixed properties to their standard names before sanitizing.
export function normalizeBookStyleDeclaration(declaration: BookStyleDeclaration): BookStyleDeclaration {
  return normalizeEpubDeclarationValue({
    ...declaration,
    property: normalizeEpubPropertyName(declaration.property.trim().toLowerCase()),
  });
}

function normalizeEpubPropertyName(property: string) {
  return epubPropertyAliases.get(property) ?? property;
}

function normalizeEpubDeclarationValue(declaration: BookStyleDeclaration): BookStyleDeclaration {
  if (declaration.property === 'text-combine-upright' && /^horizontal$/i.test(declaration.value)) {
    return {...declaration, value: 'all'};
  }

  return declaration;
}

// Browsers drop unknown -epub- properties while parsing, so rename them in the source first.
export function normalizeEpubCssPrefixes(css: string) {
  return css.replace(/(^|[{;\s])(-(?:epub|webkit)-[a-z-]+)(\s*:\s*)([^;}]*)/gi, (match, prefix: string, property: string, separator: string, value: string) => {
    const normalized = normalizeEpubPropertyName(property.toLowerCase());

    if (normalized === property.toLowerCase()) {
      return match;
    }

    const normalizedValue = normalized === 'text-combine-upright' && /^\s*horizontal\s*$/i.test(value) ? 'all' : value;
    return `${prefix}${normalized}${separator}${normalizedValue}`;
  });
}

function referencesEmbeddedFont(value: string, embeddedFontFamilies: ReadonlySet<string>) {
  return value
    .split(',')
    .map((family) => family.trim().replace(/^['"]|['"]$/g, '').toLowerCase())
    .some((family) => embeddedFontFamilies.has(family));
}

function splitDeclarations(style: string) {
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let current = '';

  for (const character of style) {
    if (quote) {
      quote = character === quote ? '' : quote;
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === '(') {
      depth += 1;
    } else if (character === ')') {
      depth = Math.max(0, depth - 1);
    } else if (character === ';' && depth === 0) {
      parts.push(current);
      current = '';
      continue;
    }

    current += character;
  }

  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}
