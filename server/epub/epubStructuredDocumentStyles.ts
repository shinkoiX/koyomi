import path from 'node:path';

import * as cheerio from 'cheerio';
import {parse as parseSelector, SelectorType, type Selector} from 'css-what';
import type JSZip from 'jszip';
import postcss, {type Root, type Rule} from 'postcss';

import {
  sanitizeStructuredEpubDeclaration,
  serializeStructuredEpubDeclarations,
  type StructuredEpubStyleDeclaration,
} from './epubStructuredStylePolicy.js';
import {resolveZipHref, stripFragment} from './epubXmlUtils.js';

type Specificity = [number, number, number];

interface CascadedDeclaration extends StructuredEpubStyleDeclaration {
  sourceOrder: number;
  specificity: Specificity;
}

const dynamicPseudoClasses = new Set([
  'active',
  'focus',
  'focus-visible',
  'focus-within',
  'hover',
  'link',
  'target',
  'visited',
]);

export function createStructuredEpubStyleResolver(zip: JSZip) {
  const stylesheetCache = new Map<string, Promise<Root | null>>();

  return async (documentPath: string, source: string) => {
    const document = cheerio.load(source, {
      xml: {
        decodeEntities: false,
        xmlMode: true,
      },
    });
    const stylesheets = await collectDocumentStylesheets(
      document,
      documentPath,
      zip,
      stylesheetCache,
    );
    const declarationsByElement = new Map<object, CascadedDeclaration[]>();
    let sourceOrder = 0;

    for (const stylesheet of stylesheets) {
      stylesheet.walkRules((rule) => {
        if (!isApplicableRule(rule)) {
          return;
        }

        const declarations = rule.nodes.flatMap((node) => {
          if (node.type !== 'decl') {
            return [];
          }

          const declaration = sanitizeStructuredEpubDeclaration(node);

          if (!declaration) {
            return [];
          }

          sourceOrder += 1;
          return [{...declaration, sourceOrder}];
        });

        if (declarations.length === 0) {
          return;
        }

        const specificityByElement = matchRuleElements(document, rule);

        for (const [element, specificity] of specificityByElement) {
          const elementDeclarations = declarationsByElement.get(element) ?? [];
          elementDeclarations.push(...declarations.map((declaration) => ({
            ...declaration,
            specificity,
          })));
          declarationsByElement.set(element, elementDeclarations);
        }
      });
    }

    document('[style]').each((_index, element) => {
      const inlineStyle = document(element).attr('style') ?? '';
      const declarations = parseInlineDeclarations(inlineStyle);

      if (declarations.length === 0) {
        return;
      }

      const elementDeclarations = declarationsByElement.get(element) ?? [];
      elementDeclarations.push(...declarations.map((declaration) => ({
        ...declaration,
        sourceOrder: ++sourceOrder,
        specificity: [1, 0, 0],
      } satisfies CascadedDeclaration)));
      declarationsByElement.set(element, elementDeclarations);
    });

    document('*').each((_index, element) => {
      const declarations = declarationsByElement.get(element) ?? [];
      const selectedElement = document(element);

      if (declarations.length === 0) {
        selectedElement.removeAttr('style');
        return;
      }

      selectedElement.attr(
        'style',
        serializeStructuredEpubDeclarations(declarations
          .sort(compareCascadedDeclarations)
          .map(({important, property, value}) => ({important, property, value}))),
      );
    });

    return document.xml();
  };
}

async function collectDocumentStylesheets(
  document: cheerio.CheerioAPI,
  documentPath: string,
  zip: JSZip,
  stylesheetCache: Map<string, Promise<Root | null>>,
) {
  const stylesheets: Root[] = [];

  for (const element of document('style, link').toArray()) {
    const selectedElement = document(element);

    if (selectedElement.is('style')) {
      const stylesheet = parseStylesheet(selectedElement.text(), documentPath);

      if (stylesheet) {
        stylesheets.push(stylesheet);
      }

      continue;
    }

    const relationships = (selectedElement.attr('rel') ?? '')
      .toLowerCase()
      .split(/\s+/);
    const href = selectedElement.attr('href');

    if (!relationships.includes('stylesheet') || !href) {
      continue;
    }

    const stylesheetPath = resolveLocalResourcePath(documentPath, href);

    if (!stylesheetPath) {
      continue;
    }

    stylesheets.push(...await loadStylesheetCascade(
      stylesheetPath,
      zip,
      stylesheetCache,
      new Set(),
    ));
  }

  return stylesheets;
}

async function loadStylesheetCascade(
  stylesheetPath: string,
  zip: JSZip,
  stylesheetCache: Map<string, Promise<Root | null>>,
  ancestors: Set<string>,
): Promise<Root[]> {
  if (ancestors.has(stylesheetPath)) {
    return [];
  }

  const stylesheet = await loadStylesheet(stylesheetPath, zip, stylesheetCache);

  if (!stylesheet) {
    return [];
  }

  const nextAncestors = new Set(ancestors).add(stylesheetPath);
  const stylesheets: Root[] = [];

  for (const node of stylesheet.nodes) {
    if (node.type !== 'atrule' || node.name.toLowerCase() !== 'import') {
      continue;
    }

    const importReference = parseImportReference(node.params);
    const importPath = importReference
      ? resolveLocalResourcePath(stylesheetPath, importReference)
      : null;

    if (importPath) {
      stylesheets.push(...await loadStylesheetCascade(
        importPath,
        zip,
        stylesheetCache,
        nextAncestors,
      ));
    }
  }

  stylesheets.push(stylesheet);
  return stylesheets;
}

function loadStylesheet(
  stylesheetPath: string,
  zip: JSZip,
  stylesheetCache: Map<string, Promise<Root | null>>,
) {
  const cachedStylesheet = stylesheetCache.get(stylesheetPath);

  if (cachedStylesheet !== undefined) {
    return cachedStylesheet;
  }

  const stylesheetPromise = (async () => {
    const file = zip.file(stylesheetPath);

    if (!file) {
      return null;
    }

    return parseStylesheet(await file.async('text'), stylesheetPath);
  })();

  stylesheetCache.set(stylesheetPath, stylesheetPromise);
  return stylesheetPromise;
}

function parseStylesheet(source: string, from: string) {
  try {
    return postcss.parse(source, {from});
  } catch {
    return null;
  }
}

function parseInlineDeclarations(source: string) {
  const stylesheet = parseStylesheet(`epub-structured-inline{${source}}`, 'inline');
  const rule = stylesheet?.first;

  if (!rule || rule.type !== 'rule') {
    return [];
  }

  return rule.nodes.flatMap((node): StructuredEpubStyleDeclaration[] => {
    if (node.type !== 'decl') {
      return [];
    }

    const declaration = sanitizeStructuredEpubDeclaration(node);

    return declaration ? [declaration] : [];
  });
}

function matchRuleElements(document: cheerio.CheerioAPI, rule: Rule) {
  const specificityByElement = new Map<object, Specificity>();

  for (const selector of rule.selectors) {
    const specificity = getSupportedSelectorSpecificity(selector);

    if (!specificity) {
      continue;
    }

    try {
      document(selector).each((_index, element) => {
        const currentSpecificity = specificityByElement.get(element);

        if (!currentSpecificity || compareSpecificity(currentSpecificity, specificity) < 0) {
          specificityByElement.set(element, specificity);
        }
      });
    } catch {
      continue;
    }
  }

  return specificityByElement;
}

function getSupportedSelectorSpecificity(selector: string): Specificity | null {
  let selectorList: Selector[][];

  try {
    selectorList = parseSelector(selector);
  } catch {
    return null;
  }

  if (selectorList.some(hasUnsupportedSelectorToken)) {
    return null;
  }

  return getMaximumSpecificity(selectorList);
}

function hasUnsupportedSelectorToken(tokens: Selector[]): boolean {
  return tokens.some((token) => {
    if (token.type === SelectorType.PseudoElement) {
      return true;
    }

    if (token.type !== SelectorType.Pseudo) {
      return false;
    }

    if (dynamicPseudoClasses.has(token.name.toLowerCase())) {
      return true;
    }

    return Array.isArray(token.data) && token.data.some(hasUnsupportedSelectorToken);
  });
}

function getMaximumSpecificity(selectorList: Selector[][]): Specificity {
  return selectorList
    .map(getSpecificity)
    .reduce((maximum, specificity) => (
      compareSpecificity(maximum, specificity) >= 0 ? maximum : specificity
    ), [0, 0, 0] as Specificity);
}

function getSpecificity(tokens: Selector[]): Specificity {
  const specificity: Specificity = [0, 0, 0];

  for (const token of tokens) {
    if (token.type === SelectorType.Tag || token.type === SelectorType.PseudoElement) {
      specificity[2] += 1;
      continue;
    }

    if (token.type === SelectorType.Attribute) {
      specificity[token.name === 'id' && token.ignoreCase === 'quirks' ? 0 : 1] += 1;
      continue;
    }

    if (token.type !== SelectorType.Pseudo) {
      continue;
    }

    const pseudoName = token.name.toLowerCase();

    if (pseudoName === 'where') {
      continue;
    }

    specificity[1] += 1;

    if (
      (pseudoName === 'has' || pseudoName === 'is' || pseudoName === 'not')
      && Array.isArray(token.data)
    ) {
      specificity[1] -= 1;
      addSpecificity(specificity, getMaximumSpecificity(token.data));
    }
  }

  return specificity;
}

function addSpecificity(target: Specificity, addition: Specificity) {
  target[0] += addition[0];
  target[1] += addition[1];
  target[2] += addition[2];
}

function isApplicableRule(rule: Rule) {
  let parent = rule.parent;

  while (parent && parent.type !== 'root') {
    if (
      parent.type !== 'atrule'
      || parent.name.toLowerCase() !== 'media'
      || !/^(?:all|screen)$/i.test(parent.params.trim())
    ) {
      return false;
    }

    parent = parent.parent;
  }

  return true;
}

function compareCascadedDeclarations(left: CascadedDeclaration, right: CascadedDeclaration) {
  if (left.important !== right.important) {
    return left.important ? 1 : -1;
  }

  return compareSpecificity(left.specificity, right.specificity)
    || left.sourceOrder - right.sourceOrder;
}

function compareSpecificity(left: Specificity, right: Specificity) {
  return left[0] - right[0]
    || left[1] - right[1]
    || left[2] - right[2];
}

function parseImportReference(params: string) {
  const match = params.trim().match(/^(?:url\(\s*)?(?:"([^"]+)"|'([^']+)'|([^)'"\s]+))\s*\)?(?:\s+(?:all|screen))?$/i);
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? null;
}

function resolveLocalResourcePath(baseResourcePath: string, reference: string) {
  const normalizedReference = stripFragment(reference).replace(/\?.*$/, '').trim();

  if (!normalizedReference || /^(?:[a-z][a-z\d+.-]*:|\/)/i.test(normalizedReference)) {
    return null;
  }

  try {
    return resolveZipHref(path.posix.dirname(baseResourcePath), normalizedReference);
  } catch {
    return null;
  }
}
