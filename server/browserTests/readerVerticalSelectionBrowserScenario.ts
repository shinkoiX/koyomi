import assert from 'node:assert/strict';

import type {ChromeDevToolsClient} from '../benchmarks/chromeDevToolsClient.js';
import {
  dispatchMouse,
  dispatchTouch,
  evaluate,
  navigate,
  wait,
  waitForExpression,
} from './readerSelectionBrowserInput.js';

interface ReaderVerticalSelectionBrowserScenarioInput {
  client: ChromeDevToolsClient;
  readerUrl: string;
  sessionId: string;
}

interface ReaderVerticalSelectionTestPoints {
  forwardEdge: {x: number; y: number};
  lastCharacter: {x: number; y: number};
  start: {x: number; y: number};
}

export async function runReaderVerticalSelectionBrowserScenario({
  client,
  readerUrl,
  sessionId,
}: ReaderVerticalSelectionBrowserScenarioInput) {
  await setMobileEmulation(client, sessionId);
  await navigate(client, sessionId, readerUrl);
  await waitForExpression(
    client,
    sessionId,
    `document.querySelector('.reader-vertical-page-turn .reader-paragraph') !== null`,
  );
  const touchPoints = await installVerticalSelectionTestPoints(client, sessionId);

  await dispatchTouch(client, sessionId, 'touchStart', touchPoints.start);
  await wait(520);
  await waitForExpression(
    client,
    sessionId,
    `document.querySelector('.reader-touch-selection-highlight') !== null
      && document.getSelection().isCollapsed`,
  );
  await dispatchTouch(client, sessionId, 'touchMove', touchPoints.lastCharacter);
  await waitForExpression(
    client,
    sessionId,
    `document.querySelector('.reader-cross-page-selection-track') !== null`,
  );
  await dispatchTouch(client, sessionId, 'touchMove', touchPoints.forwardEdge);
  await wait(240);
  const touchScrollBeforeRelease = await getSelectionTrackForwardOffset(client, sessionId);

  await dispatchTouch(client, sessionId, 'touchEnd');
  const touchScrollAtRelease = await getSelectionTrackForwardOffset(client, sessionId);
  await waitForExpression(
    client,
    sessionId,
    `document.querySelector('[data-reader-selection-menu="true"]') !== null`,
  );
  await wait(120);
  const touchResult = await evaluate<{
    domOrderIsForward: boolean;
    forwardOffset: number;
    hasCustomSelection: boolean;
    hasNativeSelection: boolean;
    nextPageIsLeft: boolean;
    widestHighlight: number;
  }>(client, sessionId, `(() => ({
    domOrderIsForward: (() => {
      const pages = [...document.querySelectorAll(
        '.reader-cross-page-selection-track [data-reader-page-index]',
      )];
      return pages.every((page, index) => (
        index === 0
        || Number(pages[index - 1].dataset.readerPageIndex)
          < Number(page.dataset.readerPageIndex)
      ));
    })(),
    forwardOffset: (() => {
      const track = document.querySelector('.reader-cross-page-selection-track');
      return -track.scrollLeft;
    })(),
    hasCustomSelection: document.querySelector('.reader-touch-selection-highlight') !== null,
    hasNativeSelection: !document.getSelection().isCollapsed,
    nextPageIsLeft: (() => {
      const track = document.querySelector('.reader-cross-page-selection-track');
      const pages = [...track.querySelectorAll('[data-reader-page-index]')]
        .sort((left, right) => (
          Number(left.dataset.readerPageIndex) - Number(right.dataset.readerPageIndex)
        ));
      return pages[1].getBoundingClientRect().right
        <= pages[0].getBoundingClientRect().left + 1;
    })(),
    widestHighlight: Math.max(
      ...[...document.querySelectorAll('.reader-touch-selection-highlight')]
        .map((highlight) => highlight.getBoundingClientRect().width),
    ),
  }))()`);

  assert.ok(touchScrollBeforeRelease > 0);
  assert.equal(touchResult.domOrderIsForward, true);
  assert.equal(touchResult.hasCustomSelection, true);
  assert.equal(touchResult.hasNativeSelection, false);
  assert.equal(touchResult.nextPageIsLeft, true);
  assert.ok(touchResult.widestHighlight < 60);
  assert.ok(Math.abs(touchResult.forwardOffset - touchScrollAtRelease) < 2);

  await evaluate(client, sessionId, `document.querySelector(
    '[data-reader-selection-menu="true"] button',
  ).click()`);
  await waitForExpression(
    client,
    sessionId,
    `document.querySelector('.reader-cross-page-selection-track') === null`,
  );

  await setDesktopEmulation(client, sessionId);
  await wait(240);
  const mousePoints = await evaluate<ReaderVerticalSelectionTestPoints>(
    client,
    sessionId,
    'window.__getVerticalReaderSelectionTestPoints()',
  );
  await dispatchMouse(client, sessionId, 'mousePressed', mousePoints.start);
  await evaluate(client, sessionId, `(() => {
    const {firstText, lastNode, lastOffset} = window.__verticalReaderSelectionTestDom;
    document.getSelection().setBaseAndExtent(firstText, 0, lastNode, lastOffset + 1);
  })()`);
  await dispatchMouse(client, sessionId, 'mouseMoved', mousePoints.lastCharacter);
  await waitForExpression(
    client,
    sessionId,
    `document.querySelector('.reader-cross-page-selection-track') !== null`,
  );
  await dispatchMouse(client, sessionId, 'mouseMoved', mousePoints.forwardEdge);
  await wait(180);
  const desktopScrollBeforeRelease = await getSelectionTrackForwardOffset(client, sessionId);
  await dispatchMouse(client, sessionId, 'mouseReleased', mousePoints.forwardEdge);
  const desktopScrollAtRelease = await getSelectionTrackForwardOffset(client, sessionId);
  await wait(120);
  const desktopResult = await evaluate<{
    forwardOffset: number;
    hasSelection: boolean;
  }>(
    client,
    sessionId,
    `(() => ({
      forwardOffset: (() => {
        const track = document.querySelector('.reader-cross-page-selection-track');
        return -track.scrollLeft;
      })(),
      hasSelection: document.getSelection().toString().trim().length > 0,
    }))()`,
  );

  assert.ok(desktopScrollBeforeRelease > 0);
  assert.equal(desktopResult.hasSelection, true);
  assert.ok(Math.abs(desktopResult.forwardOffset - desktopScrollAtRelease) < 2);
  await evaluate(client, sessionId, 'document.getSelection().removeAllRanges()');
  await waitForExpression(
    client,
    sessionId,
    `document.querySelector('.reader-cross-page-selection-track') === null`,
  );

  return {
    desktopCrossPageSelection: desktopResult.hasSelection,
    desktopScrollBeforeRelease,
    touchCrossPageSelection: touchResult.hasCustomSelection,
    touchScrollBeforeRelease,
  };
}

async function installVerticalSelectionTestPoints(
  client: ChromeDevToolsClient,
  sessionId: string,
) {
  return evaluate<ReaderVerticalSelectionTestPoints>(client, sessionId, `(() => {
    window.__getVerticalReaderSelectionTestPoints = () => {
      const frame = document.querySelector('.reader-vertical-page-turn');
      const content = frame.querySelector('.reader-content');
      const paragraph = content.querySelector('.reader-paragraph');
      const firstText = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT).nextNode();
      const startRange = document.createRange();
      startRange.setStart(firstText, 0);
      startRange.setEnd(firstText, 1);
      const startRect = startRange.getClientRects()[0];
      const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
      let lastNode = null;
      let lastOffset = 0;
      let lastCharacter = null;
      let node = walker.nextNode();
      while (node) {
        for (let offset = node.data.length - 1; offset >= 0; offset -= 1) {
          if (!/\\s/u.test(node.data[offset])) {
            const range = document.createRange();
            range.setStart(node, offset);
            range.setEnd(node, offset + 1);
            const rect = range.getClientRects()[0];
            if (rect) {
              lastNode = node;
              lastOffset = offset;
              lastCharacter = {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
              };
            }
            break;
          }
        }
        node = walker.nextNode();
      }
      window.__verticalReaderSelectionTestDom = {firstText, lastNode, lastOffset};
      return {
        forwardEdge: {
          x: frame.getBoundingClientRect().left + 2,
          y: lastCharacter.y,
        },
        lastCharacter,
        start: {
          x: startRect.left + startRect.width / 2,
          y: startRect.top + startRect.height / 2,
        },
      };
    };
    return window.__getVerticalReaderSelectionTestPoints();
  })()`);
}

function getSelectionTrackForwardOffset(
  client: ChromeDevToolsClient,
  sessionId: string,
) {
  return evaluate<number>(
    client,
    sessionId,
    `(() => {
      const track = document.querySelector('.reader-cross-page-selection-track');
      return -track.scrollLeft;
    })()`,
  );
}

function setDesktopEmulation(
  client: ChromeDevToolsClient,
  sessionId: string,
) {
  return Promise.all([
    client.send('Emulation.setDeviceMetricsOverride', {
      deviceScaleFactor: 1,
      height: 800,
      mobile: false,
      width: 1280,
    }, sessionId),
    client.send('Emulation.setTouchEmulationEnabled', {
      enabled: false,
    }, sessionId),
  ]);
}

function setMobileEmulation(
  client: ChromeDevToolsClient,
  sessionId: string,
) {
  return Promise.all([
    client.send('Emulation.setDeviceMetricsOverride', {
      deviceScaleFactor: 2,
      height: 844,
      mobile: true,
      width: 390,
    }, sessionId),
    client.send('Emulation.setTouchEmulationEnabled', {
      enabled: true,
      maxTouchPoints: 1,
    }, sessionId),
  ]);
}
