import type {ChromeDevToolsClient} from '../benchmarks/chromeDevToolsClient.js';

export function dispatchTouch(
  client: ChromeDevToolsClient,
  sessionId: string,
  type: 'touchEnd' | 'touchMove' | 'touchStart',
  point?: {x: number; y: number},
) {
  return client.send('Input.dispatchTouchEvent', {
    touchPoints: point
      ? [{
          force: 1,
          id: 0,
          radiusX: 1,
          radiusY: 1,
          x: point.x,
          y: point.y,
        }]
      : [],
    type,
  }, sessionId);
}

export function dispatchMouse(
  client: ChromeDevToolsClient,
  sessionId: string,
  type: 'mouseMoved' | 'mousePressed' | 'mouseReleased',
  point: {x: number; y: number},
) {
  const isPressed = type !== 'mouseReleased';
  return client.send('Input.dispatchMouseEvent', {
    button: type === 'mouseMoved' ? 'none' : 'left',
    buttons: isPressed ? 1 : 0,
    clickCount: type === 'mouseMoved' ? 0 : 1,
    type,
    x: point.x,
    y: point.y,
  }, sessionId);
}

export async function waitForExpression(
  client: ChromeDevToolsClient,
  sessionId: string,
  expression: string,
  timeoutMs = 15_000,
) {
  const startedAt = performance.now();

  while (performance.now() - startedAt < timeoutMs) {
    if (await evaluate<boolean>(client, sessionId, expression)) {
      return;
    }

    await wait(25);
  }

  throw new Error(`Browser condition timed out: ${expression}`);
}

export async function evaluate<T>(
  client: ChromeDevToolsClient,
  sessionId: string,
  expression: string,
) {
  const response = await client.send<{
    exceptionDetails?: {text?: string};
    result: {description?: string; value?: T};
  }>('Runtime.evaluate', {
    expression,
    returnByValue: true,
  }, sessionId);

  if (response.exceptionDetails) {
    throw new Error(response.exceptionDetails.text ?? response.result.description ?? 'Browser evaluation failed.');
  }

  return response.result.value as T;
}

export async function navigate(
  client: ChromeDevToolsClient,
  sessionId: string,
  url: string,
) {
  const loaded = client.once('Page.loadEventFired', sessionId);
  await client.send('Page.navigate', {url}, sessionId);
  await loaded;
}

export function wait(durationMs: number) {
  return new Promise((resolve) => setTimeout(resolve, durationMs));
}
