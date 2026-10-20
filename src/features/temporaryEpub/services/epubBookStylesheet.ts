import {scopeBookSelectorList} from '@shared/epubBookStyles/epubBookSelectors.js';
import {bookStyleBaseCss} from '@shared/epubBookStyles/epubBookStyleMarkup.js';
import {
  normalizeEpubCssPrefixes,
  sanitizeBookStyleDeclaration,
  serializeBookStyleDeclarations,
  type BookStyleDeclaration,
} from '@shared/epubBookStyles/epubBookStylePolicy.js';
import {rewriteEpubCssUrls} from '@shared/epubBookStyles/epubBookStyleSources.js';

export interface EpubBookStylesheetSource {
  basePath: string;
  css: string;
}

export interface EpubBookStylesheet {
  css: string;
  embeddedFontFamilies: Set<string>;
}

// Turns the book's stylesheets into rules scoped to the Koyomi reader content. Parsing uses the
// browser's CSS engine, so it runs while an EPUB is opened in the page.
export function buildEpubBookStylesheet(
  sources: EpubBookStylesheetSource[],
  resolveResourceUrl: (path: string) => string | null,
): EpubBookStylesheet {
  const sheets = sources.flatMap((source) => {
    const sheet = parseStylesheet(rewriteEpubCssUrls(normalizeEpubCssPrefixes(source.css), source.basePath, resolveResourceUrl));
    return sheet ? [sheet] : [];
  });
  const fontFaceCss: string[] = [];
  const embeddedFontFamilies = new Set<string>();

  for (const sheet of sheets) {
    for (const rule of Array.from(sheet.cssRules)) {
      if (rule instanceof CSSFontFaceRule && isLoadableFontFace(rule)) {
        const family = rule.style.getPropertyValue('font-family').trim().replace(/^['"]|['"]$/g, '').toLowerCase();

        if (family) {
          embeddedFontFamilies.add(family);
          fontFaceCss.push(rule.cssText);
        }
      }
    }
  }

  const ruleCss = sheets.flatMap((sheet) => convertRules(Array.from(sheet.cssRules), embeddedFontFamilies));

  return {
    css: [bookStyleBaseCss, ...fontFaceCss, ...ruleCss].join('\n'),
    embeddedFontFamilies,
  };
}

function convertRules(rules: CSSRule[], embeddedFontFamilies: ReadonlySet<string>): string[] {
  return rules.flatMap((rule) => {
    if (rule instanceof CSSStyleRule) {
      const selector = scopeBookSelectorList(rule.selectorText);
      const declarations = selector ? readDeclarations(rule.style, embeddedFontFamilies) : [];
      return selector && declarations.length > 0
        ? [`${selector} { ${serializeBookStyleDeclarations(declarations)}; }`]
        : [];
    }

    if (rule instanceof CSSMediaRule || rule instanceof CSSSupportsRule) {
      const nested = convertRules(Array.from(rule.cssRules), embeddedFontFamilies);
      const keyword = rule instanceof CSSMediaRule ? '@media' : '@supports';
      return nested.length > 0 ? [`${keyword} ${rule.conditionText} {\n${nested.join('\n')}\n}`] : [];
    }

    return [];
  });
}

function readDeclarations(style: CSSStyleDeclaration, embeddedFontFamilies: ReadonlySet<string>) {
  const declarations: BookStyleDeclaration[] = [];

  for (let index = 0; index < style.length; index += 1) {
    const property = style.item(index);
    const sanitized = sanitizeBookStyleDeclaration({
      important: style.getPropertyPriority(property) === 'important',
      property,
      value: style.getPropertyValue(property),
    }, embeddedFontFamilies);

    if (sanitized) {
      declarations.push(sanitized);
    }
  }

  return declarations;
}

function isLoadableFontFace(rule: CSSFontFaceRule) {
  const source = rule.style.getPropertyValue('src');
  return /url\(\s*["']?(?:blob|data):/i.test(source);
}

function parseStylesheet(css: string) {
  if (typeof CSSStyleSheet === 'undefined') {
    return null;
  }

  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    return sheet;
  } catch {
    return null;
  }
}
