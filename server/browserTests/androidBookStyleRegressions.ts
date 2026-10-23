import assert from 'node:assert/strict';

import {buildEpubBookStylesheet} from '../../shared/epubBookStyles/epubBookStylesheet.js';
import {extractParagraphsFromMarkup} from '../epub/epubChapterHtml.js';
import {androidReaderTestAppearance} from './androidReaderBrowserFixture.js';
import type {AndroidReaderBrowserHost} from './androidReaderBrowserHost.js';

interface ReaderHarness {
  evaluate: <T>(expression: string) => Promise<T>;
  open: (key: string, paragraphs: string[], css: string) => Promise<void>;
  waitUntil: (expression: string) => Promise<void>;
}

export async function verifyBookStyleRegressions(flow: string, harness: ReaderHarness) {
  const {evaluate, open} = harness;
  const css = [
    '@namespace epub "http://www.idpf.org/2007/ops";',
    '.calibre, div.main {display:block;margin:1em 0;height:100%}',
    '.hidden {display:none}',
    '.restored {display:block}',
    '.indent {text-indent:2em}',
    'p {text-indent:0}',
    '#lead {text-indent:3em}',
    '#section #inline.indent {text-indent:8em}',
    '#section .tcy {text-combine-upright:all}',
    'h1, p:lang(ja) {text-align:right}',
    'h1, [epub|type~="title"] {font-style:italic}',
    'h1, :unsupported-reader-pseudo {font-weight:400}',
    '* {margin:0;padding:0;text-indent:4em}',
  ].join('\n');
  const markup = '<html lang="ja"><head><link rel="stylesheet" href="styles/main.css"/></head>'
    + '<body class="calibre"><div id="section" class="main" style="display:block">'
    + '<h1>Book heading</h1><p id="lead" class="indent"><span class="tcy">23</span> ID indent</p>'
    + '<p class="indent">Class indent</p><p>Type indent</p>'
    + '<p id="inline" class="indent" style="text-indent:5em">Inline indent</p>'
    + '<div class="hidden"><p>Hidden text</p></div>'
    + '<div class="hidden restored"><p>Visible again</p></div></div></body></html>';
  const documents = [
    {path: 'one.xhtml', markup},
    {path: 'two.xhtml', markup: '<html><head><style>p {text-align:left;font-style:normal}</style></head><body><p>Other document</p></body></html>'},
  ];
  const stylesheet = await buildEpubBookStylesheet({
    documents,
    readStylesheet: async (path) => path === 'styles/main.css' ? '@import "standard.css";'
      : path === 'styles/standard.css' ? css : null,
    resolveResourceUrl: () => null,
  });
  const paragraphs = documents.flatMap((document) => extractParagraphsFromMarkup(
    'book', document.path, document.markup, new Map(), '1', stylesheet.embeddedFontFamilies,
  ));
  await evaluate(`window.koyomiReader.applyConfig(${JSON.stringify(flow)},'pageTurn',${JSON.stringify({...androidReaderTestAppearance, paragraphSpacing: 2})},null,false,{})`);
  await open(`${flow}-book-regressions`, paragraphs, stylesheet.css);
  const result = await evaluate<{
    ancestorDisplays: string[]; hiddenDisplay: string; restoredDisplay: string; indents: number[];
    firstAlignment: string; secondAlignment: string; combine: string;
    headingStyle: string; headingWeight: string; paragraphSpacing: string;
  }>(`(() => {
    const content = document.getElementById('publication');
    const blocks = [...content.querySelectorAll('[data-epub-tag="p"]')];
    const em = el => Math.round(parseFloat(getComputedStyle(el).textIndent) / parseFloat(getComputedStyle(el).fontSize));
    const heading = content.querySelector('[data-epub-tag="h1"]');
    return {
      ancestorDisplays:[...content.querySelectorAll('.reader-epub-ancestor:not(.hidden)')].map(el=>getComputedStyle(el).display),
      hiddenDisplay:getComputedStyle(content.querySelector('.hidden')).display,
      restoredDisplay:getComputedStyle(content.querySelector('.restored')).display,
      indents:blocks.slice(0,4).map(em),
      firstAlignment:getComputedStyle(blocks[0]).textAlign,
      secondAlignment:getComputedStyle(blocks.at(-1)).textAlign,
      combine:getComputedStyle(content.querySelector('.tcy')).textCombineUpright,
      headingStyle:getComputedStyle(heading).fontStyle,
      headingWeight:getComputedStyle(heading).fontWeight,
      paragraphSpacing:getComputedStyle(content.querySelector('.reader-paragraph')).marginBottom,
    };
  })()`);
  assert.ok(result.ancestorDisplays.every((display) => display === 'contents'), JSON.stringify(result));
  assert.equal(result.hiddenDisplay, 'none');
  assert.equal(result.restoredDisplay, 'contents');
  assert.deepEqual(result.indents, [3, 2, 0, 5]);
  assert.equal(result.firstAlignment, 'right');
  assert.equal(result.secondAlignment, 'left');
  assert.equal(result.combine, 'all');
  assert.equal(result.headingStyle, 'italic');
  assert.equal(result.headingWeight, '400');
  if (flow === 'horizontal') assert.equal(result.paragraphSpacing, '32px');
}

export async function verifyDelayedBookFont(flow: string, host: AndroidReaderBrowserHost, harness: ReaderHarness) {
  const font = host.deferFont();
  try {
    const text = 'iiii iiii iiii iiii iiii iiii iiii iiii '.repeat(20);
    const paragraphs = Array.from({length: 6}, () =>
      '<span class="reader-epub-root reader-epub-ancestor" data-epub-tag="html">'
      + `<span class="reader-epub-block" data-epub-tag="p">${text}</span></span>`);
    const css = `@font-face{font-family:ReaderTestWide;src:url("${font.url}");font-display:swap}`
      + '.reader-content .reader-epub-ancestor{display:contents}'
      + '.reader-content .reader-epub-block{display:block;font-family:ReaderTestWide}';
    await harness.open(`${flow}-font-loading`, paragraphs, css);
    await harness.waitUntil('document.fonts.status === "loading"');
    const initial = await harness.evaluate<number>('window.__readerTestSnapshot().pageCount');
    font.release();
    await harness.waitUntil('document.fonts.status === "loaded" && window.__readerTestMessages.filter(x=>x.startsWith("ready|")).length >= 2');
    const loaded = await harness.evaluate<number>('window.__readerTestSnapshot().pageCount');
    assert.ok(loaded > initial, `${flow}: font metrics did not repaginate: ${initial} -> ${loaded}`);
    const bounds = await harness.evaluate<{width: number; height: number; scrollWidth: number; scrollHeight: number}>(`(() => {
      const el=document.querySelector('.reader-page-surface[data-page-index="0"] .reader-page-content');
      return {width:el.clientWidth,height:el.clientHeight,scrollWidth:el.scrollWidth,scrollHeight:el.scrollHeight};
    })()`);
    assert.ok(bounds.scrollWidth <= bounds.width + 1 && bounds.scrollHeight <= bounds.height + 1, JSON.stringify(bounds));
  } finally {
    font.release();
  }
}
