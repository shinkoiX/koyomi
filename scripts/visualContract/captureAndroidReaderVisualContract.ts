import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';

interface VisualContract {
  environment: {
    animationScale: number;
    fontScale: number;
    locale: string;
  };
  scenarios: Array<{id: string}>;
  viewports: Array<{
    height: number;
    id: string;
    width: number;
  }>;
}

interface DeviceDisplayState {
  animationScales: Record<string, string>;
  densityOverride: string | null;
  fontScale: string;
  sizeOverride: string | null;
}

const repositoryDirectory = path.resolve(import.meta.dirname, '../..');
const adbExecutable = process.env.ADB_BIN?.trim() || 'adb';
const androidDirectory = path.join(repositoryDirectory, 'android');
const apkPath = path.join(
  repositoryDirectory,
  'android/app/build/outputs/apk/internal/app-internal.apk',
);
const outputDirectory = path.join(
  repositoryDirectory,
  'build/visual-contract/android',
);
const packageName = 'app.koyomi.android.internal';
const activityName = 'app.koyomi.android.VisualContractActivity';
const readerScenarioIds = new Set(['reader-overlay', 'manga-reader-overlay']);
const animationScaleSettings = [
  'animator_duration_scale',
  'transition_animation_scale',
  'window_animation_scale',
];
const contract = JSON.parse(
  await readFile(
    path.join(repositoryDirectory, 'design/visual-test-contract.json'),
    'utf8',
  ),
) as VisualContract;
const scenarios = contract.scenarios.filter(({id}) => readerScenarioIds.has(id));
const serial = resolveDeviceSerial();

assert.deepEqual(
  scenarios.map(({id}) => id),
  [...readerScenarioIds],
);

execFileSync('./gradlew', [':app:assembleInternal'], {
  cwd: androidDirectory,
  stdio: 'inherit',
});
const initialDisplayState = readDeviceDisplayState();

try {
  adb(['install', '-r', apkPath]);
  setContractEnvironment();

  for (const scenario of scenarios) {
    for (const viewport of contract.viewports) {
      adbShell(['wm', 'size', `${viewport.width}x${viewport.height}`]);
      adbShell(['wm', 'density', '160']);
      adbShell(['am', 'force-stop', packageName]);
      adbShell([
        'am',
        'start',
        '-W',
        '-n',
        `${packageName}/${activityName}`,
        '--es',
        'scenario',
        scenario.id,
      ]);
      await wait(1_000);

      const scenarioDirectory = path.join(outputDirectory, scenario.id);
      const screenshot = adb(
        ['exec-out', 'screencap', '-p'],
        null,
      );

      await mkdir(scenarioDirectory, {recursive: true});
      await writeFile(
        path.join(scenarioDirectory, `${viewport.id}.png`),
        screenshot,
      );
    }
  }

  await writeFile(
    path.join(outputDirectory, 'capture.json'),
    `${JSON.stringify({
      environment: contract.environment,
      scenarios: scenarios.map(({id}) => id),
      serial,
      viewports: contract.viewports,
    }, null, 2)}\n`,
  );
} finally {
  restoreDeviceDisplayState(initialDisplayState);
}

console.log(`Captured ${scenarios.length * contract.viewports.length} Android reader screenshots.`);

function resolveDeviceSerial() {
  const configuredSerial = process.env.ANDROID_SERIAL?.trim();

  if (configuredSerial) {
    return configuredSerial;
  }

  const devices = execFileSync(adbExecutable, ['devices'], {encoding: 'utf8'})
    .split(/\r?\n/)
    .map((line) => line.match(/^(\S+)\s+device$/)?.[1])
    .filter((device): device is string => Boolean(device));

  assert.equal(
    devices.length,
    1,
    'Exactly one online Android device is required, or set ANDROID_SERIAL.',
  );
  return devices[0]!;
}

function readDeviceDisplayState(): DeviceDisplayState {
  return {
    animationScales: Object.fromEntries(
      animationScaleSettings.map((setting) => [
        setting,
        adbShell(['settings', 'get', 'global', setting], 'utf8').trim(),
      ]),
    ),
    densityOverride: readOverride(adbShell(['wm', 'density'], 'utf8'), 'density'),
    fontScale: adbShell(['settings', 'get', 'system', 'font_scale'], 'utf8').trim(),
    sizeOverride: readOverride(adbShell(['wm', 'size'], 'utf8'), 'size'),
  };
}

function setContractEnvironment() {
  for (const setting of animationScaleSettings) {
    adbShell([
      'settings',
      'put',
      'global',
      setting,
      String(contract.environment.animationScale),
    ]);
  }

  adbShell([
    'settings',
    'put',
    'system',
    'font_scale',
    String(contract.environment.fontScale),
  ]);
}

function restoreDeviceDisplayState(state: DeviceDisplayState) {
  adbShell([
    'wm',
    'size',
    state.sizeOverride ?? 'reset',
  ]);
  adbShell([
    'wm',
    'density',
    state.densityOverride ?? 'reset',
  ]);

  for (const setting of animationScaleSettings) {
    adbShell([
      'settings',
      'put',
      'global',
      setting,
      state.animationScales[setting]!,
    ]);
  }

  adbShell(['settings', 'put', 'system', 'font_scale', state.fontScale]);
}

function readOverride(output: string, kind: 'density' | 'size') {
  const label = kind === 'density' ? 'Override density' : 'Override size';
  return output.match(new RegExp(`${label}: (\\S+)`))?.[1] ?? null;
}

function adbShell(
  arguments_: string[],
  encoding: BufferEncoding | null = null,
) {
  return adb(['shell', ...arguments_], encoding);
}

function adb(
  arguments_: string[],
  encoding: BufferEncoding | null = null,
) {
  return execFileSync(
    adbExecutable,
    ['-s', serial, ...arguments_],
    {
      encoding,
      maxBuffer: 32 * 1024 * 1024,
    },
  );
}

function wait(durationMs: number) {
  return new Promise((resolve) => setTimeout(resolve, durationMs));
}
