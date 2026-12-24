import assert from 'node:assert/strict';
import type {Server} from 'node:http';
import type {Express} from 'express';
import type {ChromeDevToolsClient} from '../benchmarks/chromeDevToolsClient.js';

export async function createBrowserTestTarget(
  client: ChromeDevToolsClient,
  baseUrl: string,
  authCookie: {name: string; value: string},
) {
  const {targetId} = await client.send<{targetId: string}>('Target.createTarget', {url: 'about:blank'});
  const {sessionId} = await client.send<{sessionId: string}>('Target.attachToTarget', {
    flatten: true,
    targetId,
  });

  await Promise.all([
    client.send('Page.enable', {}, sessionId),
    client.send('Runtime.enable', {}, sessionId),
    client.send('Network.enable', {}, sessionId),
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
  const cookieResult = await client.send<{success: boolean}>('Network.setCookie', {
    name: authCookie.name,
    sameSite: 'Lax',
    url: baseUrl,
    value: authCookie.value,
  }, sessionId);

  assert.equal(cookieResult.success, true);
  return {sessionId, targetId};
}

export async function createBrowserTestAuthCookie(baseUrl: string, username: string, password: string) {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    body: JSON.stringify({
      password,
      username,
    }),
    headers: {
      'content-type': 'application/json',
      origin: baseUrl,
    },
    method: 'POST',
  });
  const setCookie = response.headers.getSetCookie()[0];
  const cookiePair = setCookie?.split(';', 1)[0];
  const separatorIndex = cookiePair?.indexOf('=') ?? -1;

  assert.equal(response.status, 200);
  assert.ok(cookiePair && separatorIndex > 0);

  return {
    name: cookiePair.slice(0, separatorIndex),
    value: decodeURIComponent(cookiePair.slice(separatorIndex + 1)),
  };
}

export function listenOnRandomPort(app: Express) {
  return new Promise<Server>((resolve) => {
    const nextServer = app.listen(0, '127.0.0.1', () => resolve(nextServer));
  });
}
