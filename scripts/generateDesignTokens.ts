import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

interface DesignTokens {
  schemaVersion: number;
  colors: Record<string, string>;
  spacingDp: Record<string, number>;
  radiiDp: Record<string, number>;
  sizesDp: Record<string, number>;
  fontSizesSp: Record<string, number>;
  breakpointsDp: Record<'small' | 'medium' | 'large', number>;
  durationsMs: Record<string, number>;
  ratios: Record<string, number>;
}

interface GeneratedOutput {
  path: string;
  content: string;
}

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = resolve(repositoryRoot, 'design/tokens.json');
const tokens = JSON.parse(readFileSync(sourcePath, 'utf8')) as DesignTokens;
const outputs: GeneratedOutput[] = [
  {
    path: resolve(repositoryRoot, 'src/theme/generatedTokens.css'),
    content: renderCss(tokens),
  },
  {
    path: resolve(repositoryRoot, 'src/theme/generatedTokens.ts'),
    content: renderTypeScript(tokens),
  },
  {
    path: resolve(
      repositoryRoot,
      'android/core/designsystem/src/main/kotlin/app/koyomi/core/designsystem/GeneratedDesignTokens.kt',
    ),
    content: renderKotlin(tokens),
  },
];

if (process.argv.includes('--check')) {
  const outdatedOutputs = outputs.filter((output) => readFileSync(output.path, 'utf8') !== output.content);

  if (outdatedOutputs.length > 0) {
    process.stderr.write(
      `Generated design tokens are out of date:\n${outdatedOutputs.map((output) => `- ${output.path}`).join('\n')}\n`,
    );
    process.exitCode = 1;
  }
} else {
  for (const output of outputs) {
    mkdirSync(dirname(output.path), {recursive: true});
    writeFileSync(output.path, output.content);
  }
}

function renderCss(designTokens: DesignTokens) {
  const colorVariables = Object.entries(designTokens.colors)
    .map(([name, value]) => `  --color-${toKebabCase(name)}: ${value};`)
    .join('\n');
  const breakpointVariables = [
    `  --breakpoint-sm: ${formatRem(designTokens.breakpointsDp.small)};`,
    `  --breakpoint-md: ${formatRem(designTokens.breakpointsDp.medium)};`,
    `  --breakpoint-lg: ${formatRem(designTokens.breakpointsDp.large)};`,
  ].join('\n');
  const semanticVariables = [
    ...renderCssDimensions('spacing', designTokens.spacingDp),
    ...renderCssDimensions('radius', designTokens.radiiDp),
    ...renderCssDimensions('size', designTokens.sizesDp),
    ...renderCssDimensions('font-size', designTokens.fontSizesSp),
    ...Object.entries(designTokens.breakpointsDp).map(
      ([name, value]) => `  --koyomi-breakpoint-${toKebabCase(name)}: ${formatRem(value)};`,
    ),
    ...Object.entries(designTokens.durationsMs).map(
      ([name, value]) => `  --koyomi-duration-${toKebabCase(name)}: ${value}ms;`,
    ),
    ...Object.entries(designTokens.ratios).map(
      ([name, value]) => `  --koyomi-ratio-${toKebabCase(name)}: ${formatNumber(value)};`,
    ),
  ].join('\n');

  return `/* Generated from design/tokens.json. Do not edit directly. */\n@theme {\n${colorVariables}\n${breakpointVariables}\n}\n\n:root {\n${semanticVariables}\n}\n`;
}

function renderCssDimensions(groupName: string, values: Record<string, number>) {
  return Object.entries(values).map(
    ([name, value]) => `  --koyomi-${groupName}-${toKebabCase(name)}: ${formatRem(value)};`,
  );
}

function renderTypeScript(designTokens: DesignTokens) {
  return `// Generated from design/tokens.json. Do not edit directly.\nexport const designTokens = ${JSON.stringify(designTokens, null, 2)} as const;\n`;
}

function renderKotlin(designTokens: DesignTokens) {
  return `// Generated from design/tokens.json. Do not edit directly.
package app.koyomi.core.designsystem

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

object KoyomiColors {
${renderKotlinValues(designTokens.colors, (value) => `Color(${formatKotlinColor(value)})`)}
}

object KoyomiSpacing {
${renderKotlinValues(designTokens.spacingDp, (value) => `${formatNumber(value)}.dp`)}
}

object KoyomiRadii {
${renderKotlinValues(designTokens.radiiDp, (value) => `${formatNumber(value)}.dp`)}
}

object KoyomiSizes {
${renderKotlinValues(designTokens.sizesDp, (value) => `${formatNumber(value)}.dp`)}
}

object KoyomiFontSizes {
${renderKotlinValues(designTokens.fontSizesSp, (value) => `${formatNumber(value)}.sp`)}
}

object KoyomiBreakpoints {
${renderKotlinValues(designTokens.breakpointsDp, (value) => `${formatNumber(value)}.dp`)}
}

object KoyomiDurations {
${renderKotlinValues(designTokens.durationsMs, (value) => `${formatNumber(value)}L`, 'const val')}
}

object KoyomiRatios {
${renderKotlinValues(designTokens.ratios, (value) => `${formatNumber(value)}f`, 'const val')}
}
`;
}

function renderKotlinValues<T extends string | number>(
  values: Record<string, T>,
  formatValue: (value: T) => string,
  declaration = 'val',
) {
  return Object.entries(values)
    .map(([name, value]) => `  ${declaration} ${toPascalCase(name)} = ${formatValue(value)}`)
    .join('\n');
}

function formatKotlinColor(value: string) {
  if (value.startsWith('#')) {
    return `0xFF${value.slice(1).toUpperCase()}`;
  }

  const [red, green, blue, alpha] = value
    .slice('rgba('.length, -1)
    .split(',')
    .map((part) => Number(part.trim()));
  const alphaHex = Math.round(alpha * 255).toString(16).padStart(2, '0');
  const rgbHex = [red, green, blue]
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('');

  return `0x${alphaHex.toUpperCase()}${rgbHex.toUpperCase()}`;
}

function formatRem(logicalPixels: number) {
  return `${formatNumber(logicalPixels / 16)}rem`;
}

function formatNumber(value: number) {
  return Number(value.toFixed(10)).toString();
}

function toKebabCase(value: string) {
  return value.replace(/[A-Z]/g, (character) => `-${character.toLowerCase()}`);
}

function toPascalCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
