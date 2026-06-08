interface DefaultBookCoverPalette {
  backgroundColor: string;
  foregroundColor: string;
  ruleColor: string;
  spineColor: string;
}

interface DefaultBookCoverPresentation {
  fontSize: string;
  palette: DefaultBookCoverPalette;
  titleText: string;
}

const defaultBookCoverPalettes: DefaultBookCoverPalette[] = [
  {
    backgroundColor: '#5b4636',
    foregroundColor: '#fff7e6',
    ruleColor: 'rgba(255, 247, 230, 0.42)',
    spineColor: 'rgba(31, 21, 15, 0.26)',
  },
  {
    backgroundColor: '#31554b',
    foregroundColor: '#f2fbf6',
    ruleColor: 'rgba(242, 251, 246, 0.38)',
    spineColor: 'rgba(13, 38, 32, 0.28)',
  },
  {
    backgroundColor: '#344761',
    foregroundColor: '#f4f7fb',
    ruleColor: 'rgba(244, 247, 251, 0.38)',
    spineColor: 'rgba(12, 25, 43, 0.28)',
  },
  {
    backgroundColor: '#7a4d57',
    foregroundColor: '#fff4f5',
    ruleColor: 'rgba(255, 244, 245, 0.38)',
    spineColor: 'rgba(49, 18, 26, 0.25)',
  },
  {
    backgroundColor: '#80643d',
    foregroundColor: '#fff8e8',
    ruleColor: 'rgba(255, 248, 232, 0.4)',
    spineColor: 'rgba(54, 38, 17, 0.24)',
  },
  {
    backgroundColor: '#4a5564',
    foregroundColor: '#f7fafc',
    ruleColor: 'rgba(247, 250, 252, 0.36)',
    spineColor: 'rgba(17, 24, 39, 0.26)',
  },
  {
    backgroundColor: '#8a5a44',
    foregroundColor: '#fff6ed',
    ruleColor: 'rgba(255, 246, 237, 0.4)',
    spineColor: 'rgba(55, 30, 19, 0.24)',
  },
  {
    backgroundColor: '#4e4f78',
    foregroundColor: '#f7f6ff',
    ruleColor: 'rgba(247, 246, 255, 0.36)',
    spineColor: 'rgba(23, 24, 58, 0.28)',
  },
];

const titleBreakPattern = /[\p{P}\p{S}]|\s+/gu;
const titleSymbolOnlyPattern = /^[\p{P}\p{S}]+$/u;
const leftPairedTitleSymbols = new Set([
  '"',
  "'",
  '(',
  '[',
  '{',
  '<',
  '«',
  '‹',
  '‘',
  '“',
  '‚',
  '„',
  '（',
  '［',
  '｛',
  '｟',
  '〈',
  '《',
  '「',
  '『',
  '【',
  '〔',
  '〖',
  '〘',
  '〚',
  '〝',
  '﹁',
  '﹃',
]);
const titleHorizontalAreaPercent = 84;
const titleLineHeightRatio = 1.4;
const estimatedTitleAreaAspectRatio = 3.15;
const maxTitleCharacterAreaPercent = 38;

export function createDefaultBookCoverPresentation(title: string): DefaultBookCoverPresentation {
  const titleLines = splitDefaultCoverTitle(title);
  const estimatedLineCount = estimateTitleLineCount(titleLines);

  return {
    fontSize: buildTitleFontSize(estimatedLineCount),
    palette: selectDefaultBookCoverPalette(title),
    titleText: titleLines.map(toDefaultCoverTitleLine).join('\n'),
  };
}

function splitDefaultCoverTitle(title: string) {
  const normalizedTitle = title.trim();
  const titleLines: string[] = [];
  let titleLine = '';
  let lastTokenEndIndex = 0;

  for (const match of normalizedTitle.matchAll(titleBreakPattern)) {
    titleLine += normalizedTitle.slice(lastTokenEndIndex, match.index);
    lastTokenEndIndex = match.index + match[0].length;

    const breakToken = match[0];

    if (isLeftPairedTitleSymbol(breakToken)) {
      titleLine += breakToken;
      continue;
    }

    if (breakToken.trim()) {
      addTitleSymbolLine(titleLines, titleLine + breakToken);
      titleLine = '';
      continue;
    }

    addTitleLine(titleLines, titleLine);
    titleLine = '';
  }

  titleLine += normalizedTitle.slice(lastTokenEndIndex);
  addTitleLine(titleLines, titleLine);

  return titleLines.length > 0 ? titleLines : [normalizedTitle];
}

function addTitleSymbolLine(titleLines: string[], titleLine: string) {
  const normalizedTitleLine = titleLine.trim();

  if (titleSymbolOnlyPattern.test(normalizedTitleLine) && titleLines.length > 0) {
    titleLines[titleLines.length - 1] += normalizedTitleLine;
    return;
  }

  if (normalizedTitleLine) {
    titleLines.push(normalizedTitleLine);
    return;
  }

  if (titleLines.length > 0) {
    titleLines[titleLines.length - 1] += titleLine.trim();
  }
}

function addTitleLine(titleLines: string[], titleLine: string) {
  const normalizedTitleLine = titleLine.trim();

  if (normalizedTitleLine) {
    titleLines.push(normalizedTitleLine);
  }
}

function buildTitleFontSize(lineCount: number) {
  const widthLimitedSize = roundCssUnit(titleHorizontalAreaPercent / (lineCount * titleLineHeightRatio));

  return `min(${maxTitleCharacterAreaPercent}cqw, ${maxTitleCharacterAreaPercent}cqh, ${widthLimitedSize}cqw)`;
}

function isLeftPairedTitleSymbol(value: string) {
  return Array.from(value).every((character) => leftPairedTitleSymbols.has(character));
}

function estimateTitleLineCount(titleLines: string[]) {
  const titleCharacterCounts = titleLines.map(countTitleCharacters);
  const minimumColumnCount = titleCharacterCounts.length;
  const maximumColumnCount = titleCharacterCounts.reduce((sum, characterCount) => sum + characterCount, 0);

  for (let columnCount = minimumColumnCount; columnCount <= maximumColumnCount; columnCount += 1) {
    if (estimateRequiredTitleColumnCount(titleCharacterCounts, columnCount) <= columnCount) {
      return columnCount;
    }
  }

  return maximumColumnCount;
}

function estimateRequiredTitleColumnCount(titleCharacterCounts: number[], availableColumnCount: number) {
  const fontSizePercent = Math.min(
    maxTitleCharacterAreaPercent,
    titleHorizontalAreaPercent / (availableColumnCount * titleLineHeightRatio),
  );
  const charactersPerColumn = estimatedTitleAreaAspectRatio * 100 / fontSizePercent;

  return titleCharacterCounts.reduce((columnCount, characterCount) => {
    return columnCount + Math.max(1, Math.ceil(characterCount / charactersPerColumn));
  }, 0);
}

function countTitleCharacters(title: string) {
  return Array.from(title).length;
}

function toDefaultCoverTitleLine(titleLine: string) {
  return titleLine.toLocaleUpperCase('en-US');
}

function selectDefaultBookCoverPalette(title: string) {
  return defaultBookCoverPalettes[getStableTitleHash(title) % defaultBookCoverPalettes.length];
}

function getStableTitleHash(title: string) {
  let hash = 0;

  for (const character of Array.from(title)) {
    hash = (hash * 31 + character.codePointAt(0)!) >>> 0;
  }

  return hash;
}

function roundCssUnit(value: number) {
  return Math.round(value * 100) / 100;
}
