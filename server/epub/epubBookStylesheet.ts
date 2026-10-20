import type JSZip from 'jszip';
import postcss, {type ChildNode, type Declaration} from 'postcss';

import {scopeBookSelectorList} from '../../shared/epubBookStyles/epubBookSelectors.js';
import {bookStyleBaseCss} from '../../shared/epubBookStyles/epubBookStyleMarkup.js';
import {
  normalizeBookStyleDeclaration,
  sanitizeBookStyleDeclaration,
  serializeBookStyleDeclarations,
  type BookStyleDeclaration,
} from '../../shared/epubBookStyles/epubBookStylePolicy.js';
import {
  collectEpubDocumentStyleSources,
  mergeEpubBookStyleSources,
  rewriteEpubCssUrls,
} from '../../shared/epubBookStyles/epubBookStyleSources.js';

import {readZipText} from './epubXmlUtils.js';

export interface EpubBookStylesheet {
  css: string;
  embeddedFontFamilies: Set<string>;
}

const fontFaceDescriptors = new Set([
  'font-display',
  'font-family',
  'font-stretch',
  'font-style',
  'font-weight',
  'src',
  'unicode-range',
]);

// Builds the book's stylesheets into rules scoped to the Koyomi reader content for the Book
// styles mode. Font files are served through the reader resource endpoint.
export async function buildEpubBookStylesheet(input: {
  documents: Array<{markup: string; path: string}>;
  resolveResourceUrl: (resourcePath: string) => string;
  zip: JSZip;
}): Promise<EpubBookStylesheet> {
  const sources = mergeEpubBookStyleSources(input.documents.map((document) =>
    collectEpubDocumentStyleSources(document.markup, document.path)));
  const roots = (await Promise.all(sources.map(async (source) => {
    const css = source.kind === 'inline'
      ? source.css
      : await readZipText(input.zip, source.path).catch(() => null);
    const basePath = source.kind === 'inline' ? source.basePath : source.path;

    return css === null ? null : parseStylesheet(rewriteEpubCssUrls(css, basePath, input.resolveResourceUrl));
  }))).filter((root) => root !== null);
  const embeddedFontFamilies = new Set<string>();
  const fontFaceCss: string[] = [];

  for (const root of roots) {
    root.walkAtRules('font-face', (rule) => {
      const declarations = (rule.nodes ?? []).filter((node): node is Declaration =>
        node.type === 'decl' && fontFaceDescriptors.has(node.prop.toLowerCase()));
      const family = declarations.find((node) => node.prop.toLowerCase() === 'font-family')?.value
        .trim().replace(/^['"]|['"]$/g, '').toLowerCase();
      const source = declarations.find((node) => node.prop.toLowerCase() === 'src')?.value ?? '';

      if (family && /url\(\s*["']?\/api\//i.test(source)) {
        embeddedFontFamilies.add(family);
        fontFaceCss.push(`@font-face { ${declarations.map((node) => `${node.prop}: ${node.value}`).join('; ')}; }`);
      }
    });
  }

  const ruleCss = roots.flatMap((root) => convertNodes(root.nodes, embeddedFontFamilies));

  return {
    css: [bookStyleBaseCss, ...fontFaceCss, ...ruleCss].join('\n'),
    embeddedFontFamilies,
  };
}

function convertNodes(nodes: ChildNode[], embeddedFontFamilies: ReadonlySet<string>): string[] {
  return nodes.flatMap((node) => {
    if (node.type === 'rule') {
      const selector = scopeBookSelectorList(node.selector);
      const declarations = selector ? readDeclarations(node.nodes, embeddedFontFamilies) : [];
      return selector && declarations.length > 0
        ? [`${selector} { ${serializeBookStyleDeclarations(declarations)}; }`]
        : [];
    }

    if (node.type === 'atrule' && ['media', 'supports'].includes(node.name.toLowerCase())) {
      const nested = convertNodes(node.nodes ?? [], embeddedFontFamilies);
      return nested.length > 0 ? [`@${node.name} ${node.params} {\n${nested.join('\n')}\n}`] : [];
    }

    return [];
  });
}

function readDeclarations(nodes: ChildNode[], embeddedFontFamilies: ReadonlySet<string>) {
  return nodes.flatMap((node) => {
    if (node.type !== 'decl') {
      return [];
    }

    const sanitized = sanitizeBookStyleDeclaration(
      normalizeBookStyleDeclaration({important: node.important, property: node.prop, value: node.value}),
      embeddedFontFamilies,
    );
    return sanitized ? [sanitized] : [] as BookStyleDeclaration[];
  });
}

function parseStylesheet(css: string) {
  try {
    return postcss.parse(css);
  } catch {
    return null;
  }
}
