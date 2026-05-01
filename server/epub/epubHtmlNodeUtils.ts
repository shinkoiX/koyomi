import type {OrderedXmlNode} from '../epubReaderTypes.js';

export function getOrderedNodeTagName(node: OrderedXmlNode) {
  return Object.keys(node).find((key) => key !== ':@') ?? null;
}

export function getOrderedNodeChildren(node: OrderedXmlNode, tagName: string) {
  const value = node[tagName];
  return Array.isArray(value) ? (value as OrderedXmlNode[]) : [];
}

export function getOrderedNodeAttributes(node: OrderedXmlNode) {
  const value = node[':@'];

  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }

  return {};
}

export function findTagChildren(
  nodes: OrderedXmlNode[],
  tagName: string,
  ignoredTags: Set<string>,
): OrderedXmlNode[] | null {
  for (const node of nodes) {
    const nodeTagName = getOrderedNodeTagName(node);

    if (!nodeTagName) {
      continue;
    }

    if (nodeTagName === tagName) {
      return getOrderedNodeChildren(node, nodeTagName);
    }

    if (nodeTagName === '#text' || ignoredTags.has(nodeTagName)) {
      continue;
    }

    const children = getOrderedNodeChildren(node, nodeTagName);

    if (children.length === 0) {
      continue;
    }

    const nestedChildren = findTagChildren(children, tagName, ignoredTags);

    if (nestedChildren) {
      return nestedChildren;
    }
  }

  return null;
}
