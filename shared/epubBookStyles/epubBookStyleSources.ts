import {isExternalBookStyleHref, resolveBookStyleHref} from './epubBookStylePaths.js';

export type EpubBookStyleSource =
  | {kind: 'inline'; basePath: string; css: string}
  | {kind: 'link'; path: string};

// Stylesheets in the order a document applies them: linked sheets and <style> blocks.
export function collectEpubDocumentStyleSources(markup: string, documentPath: string): EpubBookStyleSource[] {
  const head = /<head\b[\s\S]*?<\/head>/i.exec(markup)?.[0] ?? markup;
  const sources: EpubBookStyleSource[] = [];
  const tagPattern = /<link\b[^>]*>|<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  let match: RegExpExecArray | null;

  while ((match = tagPattern.exec(head))) {
    const tag = match[0];

    if (tag.toLowerCase().startsWith('<style')) {
      const css = (match[1] ?? '').replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, '').trim();

      if (css) {
        sources.push({basePath: documentPath, css, kind: 'inline'});
      }
      continue;
    }

    const rel = readAttribute(tag, 'rel')?.toLowerCase() ?? '';
    const href = readAttribute(tag, 'href');

    const path = href && !isExternalBookStyleHref(href) ? resolveBookStyleHref(documentPath, href) : null;

    if (!path || !rel.split(/\s+/).includes('stylesheet') || rel.includes('alternate')) {
      continue;
    }

    sources.push({kind: 'link', path});
  }

  return sources;
}

// Keeps the first appearance of each stylesheet so a sheet shared by every chapter is applied once.
export function mergeEpubBookStyleSources(sourceLists: EpubBookStyleSource[][]) {
  const seen = new Set<string>();

  return sourceLists.flat().filter((source) => {
    const key = source.kind === 'link' ? `link:${source.path}` : `inline:${source.css}`;

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

export function rewriteEpubCssUrls(css: string, cssPath: string, resolveResourceUrl: (path: string) => string | null) {
  return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (match, _quote: string, href: string) => {
    if (isExternalBookStyleHref(href) || href.startsWith('data:') || href.startsWith('blob:')) {
      return match;
    }

    const resourcePath = resolveBookStyleHref(cssPath, href);
    const resourceUrl = resourcePath ? resolveResourceUrl(resourcePath) : null;
    return resourceUrl ? `url("${resourceUrl}")` : match;
  });
}

function readAttribute(tag: string, name: string) {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(tag);
  return match ? match[1] ?? match[2] ?? '' : null;
}
