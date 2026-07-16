import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn, spawnSync, type ChildProcess} from 'node:child_process';

interface ChromeDevToolsMessage {
  error?: {
    code: number;
    message: string;
  };
  id?: number;
  method?: string;
  params?: Record<string, unknown>;
  result?: unknown;
  sessionId?: string;
}

type ChromeDevToolsEventListener = (params: Record<string, unknown>) => void;

export class ChromeDevToolsClient {
  private readonly eventListeners = new Map<string, Set<ChromeDevToolsEventListener>>();
  private nextMessageId = 0;
  private readonly pendingMessages = new Map<number, {
    reject: (error: Error) => void;
    resolve: (result: unknown) => void;
  }>();

  private constructor(private readonly socket: WebSocket) {
    socket.addEventListener('message', (event) => {
      this.handleMessage(JSON.parse(String(event.data)) as ChromeDevToolsMessage);
    });
    socket.addEventListener('close', () => {
      for (const pendingMessage of this.pendingMessages.values()) {
        pendingMessage.reject(new Error('Chrome DevTools connection closed.'));
      }

      this.pendingMessages.clear();
    });
  }

  static async connect(webSocketUrl: string) {
    const socket = new WebSocket(webSocketUrl);

    await new Promise<void>((resolve, reject) => {
      socket.addEventListener('open', () => resolve(), {once: true});
      socket.addEventListener('error', () => reject(new Error('Failed to connect to Chrome DevTools.')), {once: true});
    });

    return new ChromeDevToolsClient(socket);
  }

  close() {
    this.socket.close();
  }

  on(
    method: string,
    listener: ChromeDevToolsEventListener,
    sessionId?: string,
  ) {
    const eventKey = getEventKey(method, sessionId);
    const listeners = this.eventListeners.get(eventKey) ?? new Set();

    listeners.add(listener);
    this.eventListeners.set(eventKey, listeners);

    return () => {
      listeners.delete(listener);

      if (listeners.size === 0) {
        this.eventListeners.delete(eventKey);
      }
    };
  }

  once(method: string, sessionId?: string) {
    return new Promise<Record<string, unknown>>((resolve) => {
      const unsubscribe = this.on(method, (params) => {
        unsubscribe();
        resolve(params);
      }, sessionId);
    });
  }

  send<T>(
    method: string,
    params: Record<string, unknown> = {},
    sessionId?: string,
  ) {
    const id = ++this.nextMessageId;
    const message = {
      id,
      method,
      params,
      ...(sessionId ? {sessionId} : {}),
    };

    return new Promise<T>((resolve, reject) => {
      this.pendingMessages.set(id, {
        reject,
        resolve: (result) => resolve(result as T),
      });
      this.socket.send(JSON.stringify(message));
    });
  }

  private handleMessage(message: ChromeDevToolsMessage) {
    if (message.id !== undefined) {
      const pendingMessage = this.pendingMessages.get(message.id);

      if (!pendingMessage) {
        return;
      }

      this.pendingMessages.delete(message.id);

      if (message.error) {
        pendingMessage.reject(new Error(`${message.error.message} (${message.error.code})`));
        return;
      }

      pendingMessage.resolve(message.result);
      return;
    }

    if (!message.method) {
      return;
    }

    const listeners = this.eventListeners.get(getEventKey(message.method, message.sessionId));

    for (const listener of listeners ?? []) {
      listener(message.params ?? {});
    }
  }
}

export interface LaunchedChromeDevTools {
  client: ChromeDevToolsClient;
  close: () => Promise<void>;
}

export async function launchChromeDevTools(): Promise<LaunchedChromeDevTools> {
  const chromeExecutablePath = findChromeExecutablePath();
  const userDataDirectoryPath = fs.mkdtempSync(path.join(os.tmpdir(), 'koyomi-chrome-'));
  const chromeProcess = spawn(chromeExecutablePath, [
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-default-apps',
    '--disable-extensions',
    '--disable-sync',
    '--headless=new',
    '--hide-scrollbars',
    '--no-first-run',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDirectoryPath}`,
    'about:blank',
  ], {
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  const webSocketUrl = await readDevToolsWebSocketUrl(chromeProcess);
  const client = await ChromeDevToolsClient.connect(webSocketUrl);

  return {
    client,
    async close() {
      try {
        await client.send('Browser.close');
      } catch {
        chromeProcess.kill('SIGTERM');
      }

      await waitForProcessExit(chromeProcess);
      client.close();
      fs.rmSync(userDataDirectoryPath, {force: true, recursive: true});
    },
  };
}

function findChromeExecutablePath() {
  const configuredExecutablePath = process.env.CHROME_BIN?.trim();

  if (configuredExecutablePath) {
    return configuredExecutablePath;
  }

  for (const command of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    const result = spawnSync('which', [command], {encoding: 'utf8'});
    const executablePath = result.stdout.trim();

    if (result.status === 0 && executablePath) {
      return executablePath;
    }
  }

  if (process.platform === 'darwin') {
    const result = spawnSync('mdfind', [
      "kMDItemCFBundleIdentifier == 'com.google.Chrome'",
    ], {encoding: 'utf8'});
    const appPath = result.stdout.split(/\r?\n/).find(Boolean);

    if (appPath) {
      const executablePath = path.join(appPath, 'Contents', 'MacOS', 'Google Chrome');

      if (fs.existsSync(executablePath)) {
        return executablePath;
      }
    }
  }

  throw new Error('Chrome is required for the browser performance regression test. Set CHROME_BIN to its executable.');
}

function readDevToolsWebSocketUrl(chromeProcess: ChildProcess) {
  return new Promise<string>((resolve, reject) => {
    let stderr = '';
    const timeout = setTimeout(() => {
      reject(new Error(`Chrome DevTools did not start.\n${stderr}`));
    }, 15_000);

    chromeProcess.stderr?.setEncoding('utf8');
    chromeProcess.stderr?.on('data', (chunk: string) => {
      stderr += chunk;
      const match = stderr.match(/DevTools listening on (ws:\/\/\S+)/);

      if (match) {
        clearTimeout(timeout);
        resolve(match[1]);
      }
    });
    chromeProcess.once('exit', (code) => {
      clearTimeout(timeout);
      reject(new Error(`Chrome exited before DevTools was ready with code ${code}.\n${stderr}`));
    });
  });
}

function waitForProcessExit(chromeProcess: ChildProcess) {
  if (chromeProcess.exitCode !== null) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    const timeout = setTimeout(() => {
      chromeProcess.kill('SIGKILL');
    }, 5_000);

    chromeProcess.once('exit', () => {
      clearTimeout(timeout);
      resolve();
    });
  });
}

function getEventKey(method: string, sessionId?: string) {
  return `${sessionId ?? 'browser'}:${method}`;
}
