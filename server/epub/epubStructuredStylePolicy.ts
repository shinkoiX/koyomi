import postcss, {type Declaration} from 'postcss';

export interface StructuredEpubStyleDeclaration {
  important: boolean;
  property: string;
  value: string;
}

// Keep this policy limited to local glyph and inline-text presentation. Reader
// colors, writing direction, page geometry, positioning, and motion stay owned
// by the application so publication CSS cannot take over the reader shell.
const allowedProperties = new Set([
  'font',
  'font-family',
  'font-feature-settings',
  'font-kerning',
  'font-language-override',
  'font-optical-sizing',
  'font-palette',
  'font-size',
  'font-size-adjust',
  'font-stretch',
  'font-style',
  'font-synthesis',
  'font-synthesis-position',
  'font-synthesis-small-caps',
  'font-synthesis-style',
  'font-synthesis-weight',
  'font-variant',
  'font-variant-alternates',
  'font-variant-caps',
  'font-variant-east-asian',
  'font-variant-emoji',
  'font-variant-ligatures',
  'font-variant-numeric',
  'font-variant-position',
  'font-variation-settings',
  'font-weight',
  'hyphens',
  'ruby-align',
  'ruby-overhang',
  'ruby-position',
  'text-combine-upright',
  'text-decoration',
  'text-decoration-color',
  'text-decoration-line',
  'text-decoration-skip-ink',
  'text-decoration-style',
  'text-decoration-thickness',
  'text-emphasis',
  'text-emphasis-color',
  'text-emphasis-position',
  'text-emphasis-style',
  'text-shadow',
  'text-transform',
  'text-underline-offset',
  'text-underline-position',
  'vertical-align',
]);

const propertyAliases = new Map([
  ['-epub-text-combine', 'text-combine-upright'],
  ['-epub-text-emphasis', 'text-emphasis'],
  ['-epub-text-emphasis-color', 'text-emphasis-color'],
  ['-epub-text-emphasis-position', 'text-emphasis-position'],
  ['-epub-text-emphasis-style', 'text-emphasis-style'],
  ['-webkit-text-combine', 'text-combine-upright'],
  ['-webkit-text-emphasis', 'text-emphasis'],
  ['-webkit-text-emphasis-color', 'text-emphasis-color'],
  ['-webkit-text-emphasis-position', 'text-emphasis-position'],
  ['-webkit-text-emphasis-style', 'text-emphasis-style'],
  ['-webkit-text-underline-position', 'text-underline-position'],
]);

const unsafeValuePattern = /(?:expression|image-set|url|var)\s*\(/i;

export function sanitizeStructuredEpubDeclaration(
  declaration: Pick<Declaration, 'important' | 'prop' | 'value'>,
): StructuredEpubStyleDeclaration | null {
  const originalProperty = declaration.prop.trim().toLowerCase();
  const property = propertyAliases.get(originalProperty) ?? originalProperty;
  const value = normalizePropertyValue(property, declaration.value.trim());

  if (
    !allowedProperties.has(property)
    || !value
    || value.length > 512
    || unsafeValuePattern.test(value)
    || /[\0{}<>]/.test(value)
  ) {
    return null;
  }

  return {
    important: declaration.important,
    property,
    value,
  };
}

export function sanitizeStructuredEpubInlineStyle(source: unknown) {
  if (typeof source !== 'string' || !source.trim()) {
    return '';
  }

  let rule;

  try {
    const stylesheet = postcss.parse(`epub-structured-inline{${source}}`);
    rule = stylesheet.first;
  } catch {
    return '';
  }

  if (!rule || rule.type !== 'rule') {
    return '';
  }

  const declarations = rule.nodes.flatMap((node) => {
    if (node.type !== 'decl') {
      return [];
    }

    const declaration = sanitizeStructuredEpubDeclaration(node);
    return declaration ? [declaration] : [];
  });

  return serializeStructuredEpubDeclarations(declarations);
}

export function serializeStructuredEpubDeclarations(
  declarations: StructuredEpubStyleDeclaration[],
) {
  return declarations
    .map(({property, value}) => `${property}: ${value}`)
    .join('; ');
}

function normalizePropertyValue(property: string, value: string) {
  if (property === 'text-combine-upright' && value.toLowerCase() === 'horizontal') {
    return 'all';
  }

  return value;
}
