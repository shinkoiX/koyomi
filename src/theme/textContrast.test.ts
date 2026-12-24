import assert from 'node:assert/strict';
import test from 'node:test';
import {designTokens} from './generatedTokens';

const colors = designTokens.colors;

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function checkContrast(foreground: string, background: string) {
  const a = luminance(foreground);
  const b = luminance(background);
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  assert.ok(ratio >= 4.5, `${foreground} on ${background} has contrast ${ratio.toFixed(2)}`);
}

test('shared labels and control text remain readable on light surfaces', () => {
  for (const bg of [colors.surface, colors.surfaceMuted, colors.accentSoft, colors.surfaceReaderWarm]) {
    for (const fg of [colors.fgPrimary, colors.fgSecondary, colors.fgTertiary, colors.accent, colors.accentStrong]) {
      checkContrast(fg, bg);
    }
  }
  checkContrast(colors.danger, colors.dangerSoft);
  checkContrast(colors.success, colors.successSoft);
  checkContrast(colors.menuText, colors.surfaceMuted);
  checkContrast(colors.surface, colors.fgPrimary);
  checkContrast(colors.surface, colors.accent);
  checkContrast(colors.fgPrimary, colors.surfaceMangaGray);
});

test('dark reader, overlaid titles and generated cover art have legible labels', () => {
  for (const fg of [colors.surface, colors.borderStrong, colors.readerTextMutedDark, colors.accentVivid]) {
    checkContrast(fg, colors.surfaceReaderDark);
  }
  checkContrast(colors.accentVivid, colors.fgPrimary);
  checkContrast(colors.surface, '#666666'); // 60% black over a solid white cover.
  for (const name of ['Walnut', 'Forest', 'Ink', 'Rose', 'Ochre', 'Slate', 'Clay', 'Indigo'] as const) {
    checkContrast(colors[`defaultCover${name}Foreground`], colors[`defaultCover${name}Background`]);
  }
});
