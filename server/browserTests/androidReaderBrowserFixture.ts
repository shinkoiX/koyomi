export const androidReaderTestAppearance = {
  backgroundColor: '#fafafa',
  textColor: '#1f2937',
  fontFamily: 'serif',
  fontSize: 18,
  letterSpacing: 0,
  lineHeight: 1.75,
  paragraphSpacing: 0,
  contentWidth: 42,
  pageInline: 1.5,
  pageBlock: 4,
  marginTop: 4,
  marginBottom: 4,
  marginLeft: 1.5,
  marginRight: 1.5,
};

export const androidReaderTallImage = 'data:image/svg+xml;base64,' + Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="267" height="2048">' +
  '<rect width="267" height="2048" fill="silver"/>' +
  '<text x="12" y="32">TOP</text><text x="12" y="2030">BOTTOM</text></svg>',
).toString('base64');

export function illustratedHeadingChapter(imageUrl: string) {
  return [
    '<span class="reader-heading-source" data-reader-heading-level="1">' +
      '<span style="font-size: 100%; font-weight: inherit; font-family: serif"> ' +
      '<span id="illustrated-heading" class="reader-anchor-target"></span>' +
      '<span id="image-anchor" class="reader-anchor-target"></span>' +
      '<span style="text-combine-upright: inherit">' +
      `<img class="reader-image-block" width="267" height="2048" src="${imageUrl}">` +
      '</span></span></span>',
    '<br>',
    '<span id="section-anchor" class="reader-anchor-target"></span> 1',
    '<br>',
    '<span id="opening-anchor" class="reader-anchor-target"></span> Opening paragraph after the illustration.',
    ...Array.from({length: 20}, (_, index) =>
      `Paragraph ${index}. ${'The chapter text must remain visible after the image loads. '.repeat(5)}`),
  ];
}

export interface AndroidReaderSnapshot {
  pageIndex: number;
  pageCount: number;
}

// Only the bridge is replaced. Layout, caching and page turns use the bundled renderer.
export const installAndroidReaderTestBridge = `
  window.__readerTestMessages = [];
  window.KoyomiBridge = {
    postMessage: (message) => window.__readerTestMessages.push(message)
  };
  window.__readerTestSnapshot = () => {
    const message = window.__readerTestMessages
      .filter((entry) => entry.startsWith('progress|')).at(-1);
    const [pageIndex, pageCount] =
      message.split('|').slice(1).map(Number);
    return {pageIndex, pageCount};
  };
`;
