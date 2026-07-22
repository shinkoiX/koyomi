const readerClosingPunctuation = new Set(Array.from(
  ')]}）］｝〕〉》」』】〙〗〟’”｠»',
));
const readerLineStartProhibitedCharacters = new Set([
  ...readerClosingPunctuation,
  ...Array.from(
    ',.:;!?、。，．・：；？！‼⁇⁈⁉…‥ー〜～—–‐゠'
    + 'ヽヾゝゞ々〻'
    + 'ぁぃぅぇぉっゃゅょゎゕゖ'
    + 'ァィゥェォッャュョヮヵヶ'
    + 'ㇰㇱㇲㇳㇴㇵㇶㇷㇸㇹㇺㇻㇼㇽㇾㇿ',
  ),
]);
const readerGraphemeSegmenter = new Intl.Segmenter('ja', {granularity: 'grapheme'});

interface ReaderGrapheme {
  index: number;
  segment: string;
}

interface ReaderDomGrapheme {
  offset: number;
  segment: string;
  textNode: Text;
}

export function addReaderKinsokuLineBreakHints(root: Node) {
  for (const textRun of readHintableTextRuns(root)) {
    const graphemes = textRun.flatMap((textNode) => (
      Array.from(
        readerGraphemeSegmenter.segment(textNode.data),
        ({index, segment}): ReaderDomGrapheme => ({
          offset: index,
          segment,
          textNode,
        }),
      )
    ));
    const breakOffsetsByTextNode = new Map<Text, number[]>();

    for (const graphemeIndex of getReaderKinsokuBreakGraphemeIndexes(graphemes)) {
      const grapheme = graphemes[graphemeIndex] as ReaderDomGrapheme;
      const offsets = breakOffsetsByTextNode.get(grapheme.textNode) ?? [];

      offsets.push(grapheme.offset);
      breakOffsetsByTextNode.set(grapheme.textNode, offsets);
    }

    for (const [textNode, breakOffsets] of breakOffsetsByTextNode) {
      for (const offset of [...breakOffsets].reverse()) {
        const trailingText = textNode.splitText(offset);
        const lineBreakHint = document.createElement('wbr');

        lineBreakHint.className = 'reader-kinsoku-break';
        trailingText.parentNode?.insertBefore(lineBreakHint, trailingText);
      }
    }
  }
}

export function getReaderKinsokuBreakOffsets(text: string) {
  const graphemes = Array.from(
    readerGraphemeSegmenter.segment(text),
    ({index, segment}): ReaderGrapheme => ({index, segment}),
  );
  return getReaderKinsokuBreakGraphemeIndexes(graphemes)
    .map((index) => (graphemes[index] as ReaderGrapheme).index)
    .filter((offset) => offset > 0);
}

function getReaderKinsokuBreakGraphemeIndexes(
  graphemes: Array<{segment: string}>,
) {
  const breakIndexes: number[] = [];
  let index = 0;

  while (index < graphemes.length) {
    if (!isReaderLineStartProhibited(graphemes[index]?.segment ?? '')) {
      index += 1;
      continue;
    }

    const punctuationStart = index;
    let hasClosingPunctuation = false;

    while (
      index < graphemes.length
      && isReaderLineStartProhibited(graphemes[index]?.segment ?? '')
    ) {
      hasClosingPunctuation ||= isReaderClosingPunctuation(
        graphemes[index]?.segment ?? '',
      );
      index += 1;
    }

    const precedingIndex = punctuationStart - 1;
    const precedingGrapheme = graphemes[precedingIndex];

    if (
      hasClosingPunctuation
      && precedingIndex > 0
      && precedingGrapheme
      && !/^\s+$/u.test(precedingGrapheme.segment)
    ) {
      breakIndexes.push(precedingIndex);
    }
  }

  return breakIndexes;
}

function readHintableTextRuns(root: Node) {
  const runs: Text[][] = [];
  let currentRun: Text[] = [];

  const flushRun = () => {
    if (currentRun.length > 0) {
      runs.push(currentRun);
      currentRun = [];
    }
  };

  const visit = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      currentRun.push(node as Text);
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      return;
    }

    const element = node as Element;

    if (element.matches('br, wbr, ruby, sup, sub, img, svg')) {
      flushRun();
      return;
    }

    for (const child of element.childNodes) {
      visit(child);
    }
  };

  if (root.nodeType === Node.TEXT_NODE) {
    currentRun.push(root as Text);
  } else {
    visit(root);
  }

  flushRun();
  return runs;
}

function isReaderLineStartProhibited(grapheme: string) {
  return grapheme.length > 0
    && Array.from(grapheme).every((character) => (
      readerLineStartProhibitedCharacters.has(character)
    ));
}

function isReaderClosingPunctuation(grapheme: string) {
  return Array.from(grapheme).some((character) => (
    readerClosingPunctuation.has(character)
  ));
}
