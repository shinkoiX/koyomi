import postcss, {type ChildNode, type Root} from 'postcss';

import {isExternalBookStyleHref, resolveBookStyleHref} from './epubBookStylePaths.js';
import {rewriteEpubCssUrls, type EpubBookStyleSource} from './epubBookStyleSources.js';

export interface BookStyleArchive {
  readStylesheet: (path: string) => Promise<string | null>;
  resolveResourceUrl: (path: string) => string | null;
}

// Resolve imports before either renderer sees CSS, keeping URLs relative to their owning file.
export function createBookStyleLoader(archive: BookStyleArchive) {
  const files = new Map<string, Promise<string | null>>();
  const read = (path: string) => {
    if (!files.has(path)) files.set(path, archive.readStylesheet(path));
    return files.get(path)!;
  };

  async function expand(css: string, basePath: string, ancestors: ReadonlySet<string>): Promise<Root> {
    let root: Root;
    try {
      root = postcss.parse(css);
    } catch {
      return postcss.root();
    }
    root.walkAtRules('font-face', (rule) => {
      rule.walkDecls('src', (declaration) => {
        declaration.value = resolveFontSources(declaration.value, basePath, archive.resolveResourceUrl);
      });
    });
    const expanded: ChildNode[] = [];
    for (const node of root.nodes) {
      if (node.type !== 'atrule' || node.name.toLowerCase() !== 'import') {
        if ('walkDecls' in node) {
          node.walkDecls((declaration) => {
            declaration.value = rewriteEpubCssUrls(declaration.value, basePath, archive.resolveResourceUrl);
          });
        }
        expanded.push(node);
        continue;
      }
      const reference = /^(?:url\(\s*(?:"([^"]+)"|'([^']+)'|([^\s)]+))\s*\)|"([^"]+)"|'([^']+)')\s*(.*)$/i.exec(node.params);
      if (!reference) continue;
      const href = reference[1] ?? reference[2] ?? reference[3] ?? reference[4] ?? reference[5];
      const importedPath = isExternalBookStyleHref(href) ? null : resolveBookStyleHref(basePath, href);
      if (!importedPath || ancestors.has(importedPath)) continue;
      const importedCss = await read(importedPath);
      if (importedCss === null) continue;
      const imported = await expand(importedCss, importedPath, new Set([...ancestors, importedPath]));
      expanded.push(...wrapImportConditions(imported.nodes, reference[6]));
    }
    return postcss.root().append(expanded);
  }

  return async (sources: EpubBookStyleSource[]) => {
    const roots: Root[] = [];
    for (const source of sources) {
      const basePath = source.kind === 'inline' ? source.basePath : source.path;
      const css = source.kind === 'inline' ? source.css : await read(source.path);
      if (css !== null) roots.push(await expand(css, basePath, new Set([basePath])));
    }
    return roots;
  };
}

function wrapImportConditions(nodes: ChildNode[], conditions: string) {
  const parts = postcss.list.space(conditions.trim());
  const layer = /^layer(?:\((.*)\))?$/i.exec(parts[0] ?? '');
  if (layer) parts.shift();
  const supports = /^supports\((.*)\)$/i.exec(parts[0] ?? '');
  if (supports) parts.shift();
  let wrapped = nodes;
  if (parts.length) wrapped = [postcss.atRule({name: 'media', params: parts.join(' ')}).append(wrapped)];
  if (supports) {
    const condition = supports[1];
    wrapped = [postcss.atRule({name: 'supports', params: /^[\w-]+\s*:/.test(condition) ? `(${condition})` : condition}).append(wrapped)];
  }
  if (layer) wrapped = [postcss.atRule({name: 'layer', params: layer[1] ?? ''}).append(wrapped)];
  return wrapped;
}

function resolveFontSources(source: string, basePath: string, resolve: BookStyleArchive['resolveResourceUrl']) {
  return postcss.list.comma(source).flatMap((candidate) => {
    const match = /^url\(\s*(?:"([^"]+)"|'([^']+)'|([^\s)]+))\s*\)(.*)$/i.exec(candidate.trim());
    if (!match) return [];
    const href = match[1] ?? match[2] ?? match[3];
    if (isExternalBookStyleHref(href)) return [];
    const resourcePath = resolveBookStyleHref(basePath, href);
    const url = resourcePath ? resolve(resourcePath) : null;
    return url ? [`url("${url}")${match[4]}`] : [];
  }).join(', ');
}
