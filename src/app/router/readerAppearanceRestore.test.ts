import assert from 'node:assert/strict';
import test from 'node:test';

import {readerAppearanceSettingsDefaults} from '@/features/reader/config/appearanceSettings';
import {shouldRestoreReaderPositionAfterAppearanceChange} from './readerAppearanceRestore';

test('restores reader position after layout-affecting appearance changes', () => {
  assert.equal(shouldRestoreReaderPositionAfterAppearanceChange(
    readerAppearanceSettingsDefaults,
    {...readerAppearanceSettingsDefaults, fontSize: readerAppearanceSettingsDefaults.fontSize + 1},
  ), true);
  assert.equal(shouldRestoreReaderPositionAfterAppearanceChange(
    readerAppearanceSettingsDefaults,
    {
      ...readerAppearanceSettingsDefaults,
      horizontalPageTurnMargins: {
        ...readerAppearanceSettingsDefaults.horizontalPageTurnMargins,
        left: readerAppearanceSettingsDefaults.horizontalPageTurnMargins.left + 1,
      },
    },
  ), true);
});

test('does not restore reader position for paint-only appearance changes', () => {
  assert.equal(shouldRestoreReaderPositionAfterAppearanceChange(
    readerAppearanceSettingsDefaults,
    {
      ...readerAppearanceSettingsDefaults,
      backgroundColor: 'dark',
      doubleClickFullscreenMode: false,
      textColor: 'white',
    },
  ), false);
});
