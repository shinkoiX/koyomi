import {collectEpubDocumentStyleSources} from './epubBookStyleSources.js';

export const bookDocumentAttribute = 'data-epub-document';

// Documents with the same stylesheet cascade share one scope, keeping chapter payloads compact.
export function bookStyleScopeId(documentPath: string, markup: string) {
  const sources = collectEpubDocumentStyleSources(markup, documentPath).map((source) => source.kind === 'inline'
    ? {...source, basePath: source.basePath.slice(0, source.basePath.lastIndexOf('/') + 1)} : source);
  let first = 2166136261;
  let second = 5381;
  for (const character of JSON.stringify(sources)) {
    first = Math.imul(first ^ character.charCodeAt(0), 16777619);
    second = Math.imul(second ^ character.charCodeAt(0), 33);
  }
  return `${(first >>> 0).toString(36).padStart(7, '0')}${(second >>> 0).toString(36).padStart(7, '0')}`;
}

export function bookDocumentSelector(documentPath: string) {
  return `[${bookDocumentAttribute}="${encodeURIComponent(documentPath)}"]`;
}

export function bookAttributeName(name: string, namespace: string | null = null) {
  if (name === 'class' && !namespace) return 'class';
  if (name === 'id' && !namespace) return 'data-epub-id';
  const qualified = namespace ? `${namespace}:${name}` : name;
  return `data-epub-attr-${qualified.toLowerCase().replaceAll(':', '--')}`;
}
