import type {
  ReaderAppearanceSettings,
  ReaderPageTurnMargins,
} from '@/features/reader/config/appearanceSettings';
import {messages} from '@/i18n';

import {PageTurnMarginGroup, ScrollMarginGroup} from './ReadingMarginControls';

type PageTurnMarginKey = 'horizontalPageTurnMargins' | 'verticalPageTurnMargins';

export function ReadingMarginSettingsSection({
  disabled,
  onUpdateSettings,
  settings,
}: {
  disabled: boolean;
  onUpdateSettings: (values: Partial<ReaderAppearanceSettings>) => void;
  settings: ReaderAppearanceSettings;
}) {
  function updateHorizontalScrollMargin(key: 'left' | 'right', value: number) {
    const margins = updateLockedHorizontalPair(settings.horizontalScrollMargins, key, value);
    onUpdateSettings({horizontalScrollMargins: margins});
  }

  function updateVerticalScrollMargin(key: 'bottom' | 'top', value: number) {
    const margins = updateLockedVerticalPair(settings.verticalScrollMargins, key, value);
    onUpdateSettings({verticalScrollMargins: margins});
  }

  function toggleHorizontalScrollLock() {
    const margins = settings.horizontalScrollMargins;
    const locked = !margins.locked;

    onUpdateSettings({
      horizontalScrollMargins: {...margins, locked, right: locked ? margins.left : margins.right},
    });
  }

  function toggleVerticalScrollLock() {
    const margins = settings.verticalScrollMargins;
    const locked = !margins.locked;

    onUpdateSettings({
      verticalScrollMargins: {...margins, bottom: locked ? margins.top : margins.bottom, locked},
    });
  }

  function updatePageTurnHorizontalMargin(
    settingKey: PageTurnMarginKey,
    key: 'left' | 'right',
    value: number,
  ) {
    const current = settings[settingKey];
    const margins = {...current, [key]: value};

    if (current.horizontalLocked) {
      margins.left = value;
      margins.right = value;
    }

    onUpdateSettings({
      [settingKey]: margins,
    });
  }

  function updatePageTurnVerticalMargin(
    settingKey: PageTurnMarginKey,
    key: 'bottom' | 'top',
    value: number,
  ) {
    const current = settings[settingKey];
    const margins = {...current, [key]: value};

    if (current.verticalLocked) {
      margins.bottom = value;
      margins.top = value;
    }

    onUpdateSettings({
      [settingKey]: margins,
    });
  }

  function togglePageTurnLock(settingKey: PageTurnMarginKey, axis: 'horizontal' | 'vertical') {
    const margins = settings[settingKey];

    if (axis === 'horizontal') {
      const horizontalLocked = !margins.horizontalLocked;
      onUpdateSettings({
        [settingKey]: {
          ...margins,
          horizontalLocked,
          right: horizontalLocked ? margins.left : margins.right,
        },
      });
      return;
    }

    const verticalLocked = !margins.verticalLocked;
    onUpdateSettings({
      [settingKey]: {
        ...margins,
        bottom: verticalLocked ? margins.top : margins.bottom,
        verticalLocked,
      },
    });
  }

  return (
    <div className="space-y-6">
      <ScrollMarginGroup
        axis="horizontal"
        disabled={disabled}
        locked={settings.horizontalScrollMargins.locked}
        onToggleLock={toggleHorizontalScrollLock}
        onUpdate={(key, value) => updateHorizontalScrollMargin(key as 'left' | 'right', value)}
        title={messages.settings.readingForm.horizontalScrollMargins}
        values={settings.horizontalScrollMargins}
      />
      <ScrollMarginGroup
        axis="vertical"
        disabled={disabled}
        locked={settings.verticalScrollMargins.locked}
        onToggleLock={toggleVerticalScrollLock}
        onUpdate={(key, value) => updateVerticalScrollMargin(key as 'bottom' | 'top', value)}
        title={messages.settings.readingForm.verticalScrollMargins}
        values={settings.verticalScrollMargins}
      />
      <PageTurnSettingsGroup
        disabled={disabled}
        margins={settings.horizontalPageTurnMargins}
        onToggleLock={(axis) => togglePageTurnLock('horizontalPageTurnMargins', axis)}
        onUpdateHorizontal={(key, value) =>
          updatePageTurnHorizontalMargin('horizontalPageTurnMargins', key, value)}
        onUpdateVertical={(key, value) =>
          updatePageTurnVerticalMargin('horizontalPageTurnMargins', key, value)}
        primaryAxis="horizontal"
        title={messages.settings.readingForm.horizontalPageTurnMargins}
      />
      <PageTurnSettingsGroup
        disabled={disabled}
        margins={settings.verticalPageTurnMargins}
        onToggleLock={(axis) => togglePageTurnLock('verticalPageTurnMargins', axis)}
        onUpdateHorizontal={(key, value) =>
          updatePageTurnHorizontalMargin('verticalPageTurnMargins', key, value)}
        onUpdateVertical={(key, value) =>
          updatePageTurnVerticalMargin('verticalPageTurnMargins', key, value)}
        primaryAxis="vertical"
        title={messages.settings.readingForm.verticalPageTurnMargins}
      />
    </div>
  );
}

function PageTurnSettingsGroup({
  onToggleLock,
  ...props
}: {
  disabled: boolean;
  margins: ReaderPageTurnMargins;
  onToggleLock: (axis: 'horizontal' | 'vertical') => void;
  onUpdateHorizontal: (key: 'left' | 'right', value: number) => void;
  onUpdateVertical: (key: 'bottom' | 'top', value: number) => void;
  primaryAxis: 'horizontal' | 'vertical';
  title: string;
}) {
  return (
    <PageTurnMarginGroup
      {...props}
      onToggleHorizontalLock={() => onToggleLock('horizontal')}
      onToggleVerticalLock={() => onToggleLock('vertical')}
    />
  );
}

function updateLockedHorizontalPair<T extends {left: number; locked: boolean; right: number}>(
  margins: T,
  key: 'left' | 'right',
  value: number,
) {
  return {
    ...margins,
    [key]: value,
    ...(margins.locked ? {left: value, right: value} : {}),
  };
}

function updateLockedVerticalPair<T extends {bottom: number; locked: boolean; top: number}>(
  margins: T,
  key: 'bottom' | 'top',
  value: number,
) {
  return {
    ...margins,
    [key]: value,
    ...(margins.locked ? {bottom: value, top: value} : {}),
  };
}
