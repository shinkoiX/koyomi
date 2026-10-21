import type {ChildNode, Declaration, Root} from 'postcss';

import {scopeBookSelectors} from './epubBookSelectors.js';
import {bookStyleBaseCss} from './epubBookStyleMarkup.js';
import {bookStyleScopeId} from './epubBookStyleIdentity.js';
import {createBookStyleLoader, type BookStyleArchive} from './epubBookStyleImports.js';
import {collectEpubDocumentStyleSources} from './epubBookStyleSources.js';
import {
  normalizeBookStyleDeclaration, sanitizeBookStyleDeclaration, serializeBookStyleDeclarations,
  type BookStyleDeclaration,
} from './epubBookStylePolicy.js';

export interface EpubBookStylesheet {
  css: string;
  embeddedFontFamilies: Set<string>;
}

const fontFaceDescriptors = new Set([
  'font-display', 'font-family', 'font-stretch', 'font-style', 'font-weight', 'src', 'unicode-range',
]);

export async function buildEpubBookStylesheet(input: BookStyleArchive & {
  documents: Array<{markup: string; path: string}>;
}): Promise<EpubBookStylesheet> {
  const load = createBookStyleLoader(input);
  const groups = new Map<string, Root[]>();
  for (const document of input.documents) {
    const sources = collectEpubDocumentStyleSources(document.markup, document.path);
    const key = bookStyleScopeId(document.path, document.markup);
    if (!groups.has(key)) groups.set(key, await load(sources));
  }
  const embeddedFontFamilies = new Set<string>();
  const fontFaces = new Set<string>();
  for (const roots of groups.values()) {
    for (const root of roots) {
      root.walkAtRules('font-face', (rule) => {
        const declarations = (rule.nodes ?? []).filter((node): node is Declaration =>
          node.type === 'decl' && fontFaceDescriptors.has(node.prop.toLowerCase()));
        const family = declarations.find((node) => node.prop.toLowerCase() === 'font-family')?.value
          .trim().replace(/^['"]|['"]$/g, '').toLowerCase();
        const source = declarations.find((node) => node.prop.toLowerCase() === 'src')?.value;
        if (family && source) {
          embeddedFontFamilies.add(family);
          fontFaces.add(`@font-face { ${declarations.map((node) => `${node.prop}: ${node.value}`).join('; ')}; }`);
        }
      });
    }
  }
  const rules = [...groups].flatMap(([scope, roots]) =>
    roots.flatMap((root) => convertNodes(root.nodes, scope, embeddedFontFamilies)));
  return {css: [bookStyleBaseCss, ...fontFaces, ...rules].join('\n'), embeddedFontFamilies};
}

function convertNodes(nodes: ChildNode[], documentScope: string, fonts: ReadonlySet<string>): string[] {
  return nodes.flatMap((node) => {
    if (node.type === 'rule') {
      const declarations = node.nodes.flatMap((child) => {
        if (child.type !== 'decl') return [];
        const sanitized = sanitizeBookStyleDeclaration(normalizeBookStyleDeclaration({
          important: child.important, property: child.prop, value: child.value,
        }), fonts);
        return sanitized ? [sanitized] : [];
      });
      const display = declarations.filter((declaration) => declaration.property === 'display');
      const ordinary = declarations.filter((declaration) => !display.includes(declaration));
      const ancestorDisplay = display.map((declaration) => ({
        ...declaration, value: declaration.value.toLowerCase() === 'none' ? 'none' : 'contents',
      }));
      return [
        renderRules(node.selector, documentScope, ordinary),
        renderRules(node.selector, documentScope, display, 'exclude'),
        renderRules(node.selector, documentScope, ancestorDisplay, 'only'),
      ].flat();
    }
    if (node.type === 'atrule' && ['media', 'supports', 'layer'].includes(node.name.toLowerCase())) {
      const nested = convertNodes(node.nodes ?? [], documentScope, fonts);
      return nested.length ? [`@${node.name} ${node.params} {\n${nested.join('\n')}\n}`] : [];
    }
    return [];
  });
}

function renderRules(selector: string, scope: string, declarations: BookStyleDeclaration[], ancestors?: 'only' | 'exclude') {
  if (!declarations.length) return [];
  return scopeBookSelectors(selector, scope, ancestors).map((scoped) =>
    `${scoped} { ${serializeBookStyleDeclarations(declarations)}; }`);
}
