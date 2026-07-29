(() => {
  const closingPunctuation = new Set(
    Array.from(")]}）］｝〕〉》」』】〙〗〟’”｠»")
  );
  const lineStartProhibitedCharacters = new Set([
    ...closingPunctuation,
    ...Array.from(
      ",.:;!?、。，．・：；？！‼⁇⁈⁉…‥ー〜～—–‐゠" +
      "ヽヾゝゞ々〻" +
      "ぁぃぅぇぉっゃゅょゎゕゖ" +
      "ァィゥェォッャュョヮヵヶ" +
      "ㇰㇱㇲㇳㇴㇵㇶㇷㇸㇹㇺㇻㇼㇽㇾㇿ"
    )
  ]);
  const graphemeSegmenter = new Intl.Segmenter("ja", {
    granularity: "grapheme"
  });

  function addLineBreakHints(root) {
    readHintableTextRuns(root).forEach((textRun) => {
      const graphemes = textRun.flatMap((textNode) => (
        Array.from(
          graphemeSegmenter.segment(textNode.data),
          ({index, segment}) => ({offset: index, segment, textNode})
        )
      ));
      const breakOffsetsByTextNode = new Map();

      getBreakGraphemeIndexes(graphemes).forEach((graphemeIndex) => {
        const grapheme = graphemes[graphemeIndex];
        const offsets = breakOffsetsByTextNode.get(grapheme.textNode) || [];
        offsets.push(grapheme.offset);
        breakOffsetsByTextNode.set(grapheme.textNode, offsets);
      });

      breakOffsetsByTextNode.forEach((breakOffsets, textNode) => {
        [...breakOffsets].reverse().forEach((offset) => {
          const trailingText = textNode.splitText(offset);
          const lineBreakHint = document.createElement("wbr");
          lineBreakHint.className = "reader-kinsoku-break";
          trailingText.parentNode?.insertBefore(lineBreakHint, trailingText);
        });
      });
    });
  }

  function getBreakGraphemeIndexes(graphemes) {
    const breakIndexes = [];
    let index = 0;

    while (index < graphemes.length) {
      if (!isLineStartProhibited(graphemes[index]?.segment || "")) {
        index += 1;
        continue;
      }

      const punctuationStart = index;
      let hasClosingPunctuation = false;

      while (
        index < graphemes.length &&
        isLineStartProhibited(graphemes[index]?.segment || "")
      ) {
        hasClosingPunctuation ||= isClosingPunctuation(
          graphemes[index]?.segment || ""
        );
        index += 1;
      }

      const precedingIndex = punctuationStart - 1;
      const precedingGrapheme = graphemes[precedingIndex];

      if (
        hasClosingPunctuation &&
        precedingIndex > 0 &&
        precedingGrapheme &&
        !/^\s+$/u.test(precedingGrapheme.segment)
      ) {
        breakIndexes.push(precedingIndex);
      }
    }

    return breakIndexes;
  }

  function readHintableTextRuns(root) {
    const runs = [];
    let currentRun = [];
    const flushRun = () => {
      if (currentRun.length > 0) {
        runs.push(currentRun);
        currentRun = [];
      }
    };
    const visit = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        currentRun.push(node);
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) {
        return;
      }
      if (node.matches("br, wbr, ruby, sup, sub, img, svg")) {
        flushRun();
        return;
      }
      [...node.childNodes].forEach(visit);
    };

    if (root.nodeType === Node.TEXT_NODE) {
      currentRun.push(root);
    } else {
      visit(root);
    }
    flushRun();
    return runs;
  }

  function isLineStartProhibited(grapheme) {
    return grapheme.length > 0 && Array.from(grapheme).every((character) => (
      lineStartProhibitedCharacters.has(character)
    ));
  }

  function isClosingPunctuation(grapheme) {
    return Array.from(grapheme).some((character) => (
      closingPunctuation.has(character)
    ));
  }

  window.KoyomiReaderKinsoku = {addLineBreakHints};
})();
