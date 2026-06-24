import {Lock, Unlock, X} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {DropdownSelect} from '@/components/shared/DropdownSelect';
import {
  getTextColorForBackground,
  readerAppearanceRanges,
  readerBackgroundThemes,
  readerColorThemes,
  readerFontFamilies,
  readerReadingDirections,
  readerReadingModes,
  type ReaderAppearanceSettingKey,
  type ReaderAppearanceSettings,
} from '@/features/reader/config/appearanceSettings';
import {messages} from '@/i18n';

interface ReaderSettingsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onResetSettings: () => void;
  onUpdateSetting: <K extends ReaderAppearanceSettingKey>(key: K, value: ReaderAppearanceSettings[K]) => void;
  settings: ReaderAppearanceSettings;
}

export function ReaderSettingsSheet({
  isOpen,
  onClose,
  onResetSettings,
  onUpdateSetting,
  settings,
}: ReaderSettingsSheetProps) {
  const usesFourWayMargins = settings.readingMode === 'pageTurn';

  function updateHorizontalMargin(key: 'horizontalMarginLeft' | 'horizontalMarginRight', value: number) {
    onUpdateSetting(key, value);

    if (settings.horizontalMarginsLocked) {
      onUpdateSetting(key === 'horizontalMarginLeft' ? 'horizontalMarginRight' : 'horizontalMarginLeft', value);
    }
  }

  function toggleHorizontalMarginsLock() {
    const nextLocked = !settings.horizontalMarginsLocked;

    onUpdateSetting('horizontalMarginsLocked', nextLocked);

    if (nextLocked) {
      onUpdateSetting('horizontalMarginRight', settings.horizontalMarginLeft);
    }
  }

  function updateVerticalMargin(key: 'verticalMarginTop' | 'verticalMarginBottom', value: number) {
    onUpdateSetting(key, value);

    if (settings.verticalMarginsLocked) {
      onUpdateSetting(key === 'verticalMarginTop' ? 'verticalMarginBottom' : 'verticalMarginTop', value);
    }
  }

  function toggleVerticalMarginsLock() {
    const nextLocked = !settings.verticalMarginsLocked;

    onUpdateSetting('verticalMarginsLocked', nextLocked);

    if (nextLocked) {
      onUpdateSetting('verticalMarginBottom', settings.verticalMarginTop);
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            animate={{opacity: 1}}
            className="fixed inset-0 z-[110] bg-overlay/20"
            exit={{opacity: 0}}
            initial={{opacity: 0}}
            onClick={onClose}
            onTouchMove={(event) => event.stopPropagation()}
            onWheel={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
          />

          <motion.div
            animate={{y: 0}}
            className="fixed bottom-0 left-0 right-0 z-[120] mx-auto flex h-[45vh] min-h-80 max-w-2xl flex-col rounded-t-2xl bg-surface shadow-2xl"
            exit={{y: '100%'}}
            initial={{y: '100%'}}
            onTouchMove={(event) => event.stopPropagation()}
            onWheel={(event) => event.stopPropagation()}
            transition={{type: 'spring', damping: 25, stiffness: 200}}
          >
            <div className="reader-settings-scroll flex-1 space-y-6 overflow-y-auto px-5 pb-6 pt-5">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-fg-primary">{messages.reader.readingSettings}</h3>
                <button
                  className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-primary"
                  onClick={onClose}
                  type="button"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4">
                <h4 className="text-sm font-semibold uppercase tracking-wider text-fg-secondary">
                  {messages.reader.typographyAndColors}
                </h4>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex items-center justify-between rounded-xl bg-surface-muted p-3">
                    <span className="text-sm font-medium text-fg-secondary">{messages.reader.size}</span>
                    <div className="flex items-center gap-3">
                      <button
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-fg-secondary shadow-sm transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                        disabled={settings.fontSize <= readerAppearanceRanges.fontSize.min}
                        onClick={() => onUpdateSetting('fontSize', settings.fontSize - readerAppearanceRanges.fontSize.step)}
                        type="button"
                      >
                        -
                      </button>
                      <span className="w-6 text-center text-sm font-bold">{settings.fontSize}</span>
                      <button
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-fg-secondary shadow-sm transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                        disabled={settings.fontSize >= readerAppearanceRanges.fontSize.max}
                        onClick={() => onUpdateSetting('fontSize', settings.fontSize + readerAppearanceRanges.fontSize.step)}
                        type="button"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-surface-muted p-3">
                    <span className="text-sm font-medium text-fg-secondary">{messages.reader.font}</span>
                    <DropdownSelect
                      buttonClassName="px-3 py-2"
                      className="w-36"
                      menuClassName="right-0"
                      onChange={(value) => onUpdateSetting('fontFamily', value as ReaderAppearanceSettings['fontFamily'])}
                      optionClassName="px-3 py-2 font-semibold"
                      options={readerFontFamilies.map((fontFamily) => ({
                        label: getFontFamilyLabel(fontFamily),
                        value: fontFamily,
                      }))}
                      value={settings.fontFamily}
                      valueClassName="font-bold text-fg-primary"
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-surface-muted p-3">
                    <span className="text-sm font-medium text-fg-secondary">{messages.reader.textColor}</span>
                    <div className="flex gap-2">
                      {readerColorThemes.map((textColor) => (
                        <button
                          key={textColor}
                          className={`h-6 w-6 rounded-full ${getTextColorClassName(textColor)} ${
                            settings.textColor === textColor ? 'ring-2 ring-accent ring-offset-1' : ''
                          }`}
                          onClick={() => onUpdateSetting('textColor', textColor)}
                          type="button"
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-surface-muted p-3">
                    <span className="text-sm font-medium text-fg-secondary">{messages.reader.background}</span>
                    <div className="flex gap-2">
                      {readerBackgroundThemes.map((backgroundColor) => (
                        <button
                          key={backgroundColor}
                          className={`h-6 w-6 rounded-full border ${getBackgroundClassName(backgroundColor)} ${
                            settings.backgroundColor === backgroundColor ? 'ring-2 ring-accent ring-offset-1' : ''
                          }`}
                          onClick={() => {
                            onUpdateSetting('backgroundColor', backgroundColor);
                            onUpdateSetting('textColor', getTextColorForBackground(backgroundColor));
                          }}
                          type="button"
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-sm font-semibold uppercase tracking-wider text-fg-secondary">
                  {messages.reader.spacing}
                </h4>
                <div className="space-y-3">
                  <SheetRangeSetting
                    label={messages.reader.line}
                    max={readerAppearanceRanges.lineHeight.max}
                    min={readerAppearanceRanges.lineHeight.min}
                    onChange={(value) => onUpdateSetting('lineHeight', value)}
                    step={readerAppearanceRanges.lineHeight.step}
                    value={settings.lineHeight}
                  />
                  <SheetRangeSetting
                    label={messages.reader.paragraph}
                    max={readerAppearanceRanges.paragraphSpacing.max}
                    min={readerAppearanceRanges.paragraphSpacing.min}
                    onChange={(value) => onUpdateSetting('paragraphSpacing', value)}
                    step={readerAppearanceRanges.paragraphSpacing.step}
                    value={settings.paragraphSpacing}
                  />
                  <SheetRangeSetting
                    label={messages.reader.letter}
                    max={readerAppearanceRanges.letterSpacing.max}
                    min={readerAppearanceRanges.letterSpacing.min}
                    onChange={(value) => onUpdateSetting('letterSpacing', value)}
                    step={readerAppearanceRanges.letterSpacing.step}
                    value={settings.letterSpacing}
                  />
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-sm font-semibold uppercase tracking-wider text-fg-secondary">
                  {messages.reader.readingDirection}
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  {readerReadingDirections.map((readingDirection, index) => (
                    <button
                      key={readingDirection}
                      className={`rounded-xl p-3 text-sm font-semibold transition-colors ${
                        settings.readingDirection === readingDirection
                          ? 'bg-accent-soft text-accent ring-1 ring-pink-200'
                          : 'bg-surface-muted text-fg-secondary hover:bg-surface'
                      }`}
                      onClick={() => {
                        onUpdateSetting('readingDirection', readingDirection);
                      }}
                      type="button"
                    >
                      {messages.reader.readingDirectionOptions[index]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-sm font-semibold uppercase tracking-wider text-fg-secondary">
                  {messages.reader.readingMode}
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  {readerReadingModes.map((readingMode, index) => (
                    <button
                      key={readingMode}
                      className={`rounded-xl p-3 text-sm font-semibold transition-colors ${
                        settings.readingMode === readingMode
                          ? 'bg-accent-soft text-accent ring-1 ring-pink-200'
                          : 'bg-surface-muted text-fg-secondary hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40'
                      }`}
                      onClick={() => onUpdateSetting('readingMode', readingMode)}
                      type="button"
                    >
                      {messages.reader.readingModeOptions[index]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h4 className="text-sm font-semibold uppercase tracking-wider text-fg-secondary">
                    {usesFourWayMargins
                      ? messages.reader.margins
                      : settings.readingDirection === 'horizontal'
                      ? messages.reader.horizontalMargins
                      : messages.reader.verticalMargins}
                  </h4>
                  <div className="flex items-center gap-2">
                    {(usesFourWayMargins || settings.readingDirection === 'horizontal') && (
                      <MarginLockButton
                        isLocked={settings.horizontalMarginsLocked}
                        lockedTitle={messages.reader.unlockHorizontalMargins}
                        onClick={toggleHorizontalMarginsLock}
                        unlockedTitle={messages.reader.lockHorizontalMargins}
                      />
                    )}
                    {(usesFourWayMargins || settings.readingDirection === 'vertical') && (
                      <MarginLockButton
                        isLocked={settings.verticalMarginsLocked}
                        lockedTitle={messages.reader.unlockVerticalMargins}
                        onClick={toggleVerticalMarginsLock}
                        unlockedTitle={messages.reader.lockVerticalMargins}
                      />
                    )}
                  </div>
                </div>
                <div className="space-y-3">
                  {settings.readingDirection === 'horizontal' ? (
                    <>
                      <SheetRangeSetting
                        label={messages.reader.marginLeft}
                        max={readerAppearanceRanges.horizontalMargin.max}
                        min={readerAppearanceRanges.horizontalMargin.min}
                        onChange={(value) => updateHorizontalMargin('horizontalMarginLeft', value)}
                        step={readerAppearanceRanges.horizontalMargin.step}
                        value={settings.horizontalMarginLeft}
                      />
                      <SheetRangeSetting
                        label={messages.reader.marginRight}
                        max={readerAppearanceRanges.horizontalMargin.max}
                        min={readerAppearanceRanges.horizontalMargin.min}
                        onChange={(value) => updateHorizontalMargin('horizontalMarginRight', value)}
                        step={readerAppearanceRanges.horizontalMargin.step}
                        value={settings.horizontalMarginRight}
                      />
                      {usesFourWayMargins && (
                        <>
                          <SheetRangeSetting
                            label={messages.reader.marginTop}
                            max={readerAppearanceRanges.verticalMargin.max}
                            min={readerAppearanceRanges.verticalMargin.min}
                            onChange={(value) => updateVerticalMargin('verticalMarginTop', value)}
                            step={readerAppearanceRanges.verticalMargin.step}
                            value={settings.verticalMarginTop}
                          />
                          <SheetRangeSetting
                            label={messages.reader.marginBottom}
                            max={readerAppearanceRanges.verticalMargin.max}
                            min={readerAppearanceRanges.verticalMargin.min}
                            onChange={(value) => updateVerticalMargin('verticalMarginBottom', value)}
                            step={readerAppearanceRanges.verticalMargin.step}
                            value={settings.verticalMarginBottom}
                          />
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      <SheetRangeSetting
                        label={messages.reader.marginTop}
                        max={readerAppearanceRanges.verticalMargin.max}
                        min={readerAppearanceRanges.verticalMargin.min}
                        onChange={(value) => updateVerticalMargin('verticalMarginTop', value)}
                        step={readerAppearanceRanges.verticalMargin.step}
                        value={settings.verticalMarginTop}
                      />
                      <SheetRangeSetting
                        label={messages.reader.marginBottom}
                        max={readerAppearanceRanges.verticalMargin.max}
                        min={readerAppearanceRanges.verticalMargin.min}
                        onChange={(value) => updateVerticalMargin('verticalMarginBottom', value)}
                        step={readerAppearanceRanges.verticalMargin.step}
                        value={settings.verticalMarginBottom}
                      />
                      {usesFourWayMargins && (
                        <>
                          <SheetRangeSetting
                            label={messages.reader.marginLeft}
                            max={readerAppearanceRanges.horizontalMargin.max}
                            min={readerAppearanceRanges.horizontalMargin.min}
                            onChange={(value) => updateHorizontalMargin('horizontalMarginLeft', value)}
                            step={readerAppearanceRanges.horizontalMargin.step}
                            value={settings.horizontalMarginLeft}
                          />
                          <SheetRangeSetting
                            label={messages.reader.marginRight}
                            max={readerAppearanceRanges.horizontalMargin.max}
                            min={readerAppearanceRanges.horizontalMargin.min}
                            onChange={(value) => updateHorizontalMargin('horizontalMarginRight', value)}
                            step={readerAppearanceRanges.horizontalMargin.step}
                            value={settings.horizontalMarginRight}
                          />
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>

              <button
                className="rounded-full bg-surface-muted px-4 py-2 text-sm font-semibold text-fg-secondary transition-colors hover:text-accent"
                onClick={onResetSettings}
                type="button"
              >
                {messages.common.default}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function SheetRangeSetting({
  label,
  max,
  min,
  onChange,
  step,
  value,
}: {
  label: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  step: number;
  value: number;
}) {
  const previousValue = getSteppedSettingValue(value, step, min, max, -1);
  const nextValue = getSteppedSettingValue(value, step, min, max, 1);

  return (
    <div className="flex items-center gap-4 rounded-xl bg-surface-muted p-4">
      <span className="w-24 text-sm font-medium text-fg-secondary">{label}</span>
      <div className="ml-auto flex items-center gap-3">
        <button
          className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-fg-secondary shadow-sm transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
          disabled={value <= min}
          onClick={() => onChange(previousValue)}
          type="button"
        >
          -
        </button>
        <span className="w-12 text-center text-xs font-bold text-fg-primary">{value}</span>
        <button
          className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-fg-secondary shadow-sm transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
          disabled={value >= max}
          onClick={() => onChange(nextValue)}
          type="button"
        >
          +
        </button>
      </div>
    </div>
  );
}

function MarginLockButton({
  isLocked,
  lockedTitle,
  onClick,
  unlockedTitle,
}: {
  isLocked: boolean;
  lockedTitle: string;
  onClick: () => void;
  unlockedTitle: string;
}) {
  return (
    <button
      className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
        isLocked
          ? 'bg-accent-soft text-accent'
          : 'bg-surface-muted text-fg-secondary hover:text-accent'
      }`}
      onClick={onClick}
      title={isLocked ? lockedTitle : unlockedTitle}
      type="button"
    >
      {isLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
    </button>
  );
}

function getSteppedSettingValue(value: number, step: number, min: number, max: number, direction: -1 | 1) {
  const nextValue = Math.min(Math.max(value + step * direction, min), max);
  return Number(nextValue.toFixed(getDecimalPlaces(step)));
}

function getDecimalPlaces(value: number) {
  const [, decimalValue = ''] = String(value).split('.');
  return decimalValue.length;
}

function getFontFamilyLabel(fontFamily: string) {
  if (fontFamily === 'sans') {
    return messages.reader.fontOptions[1] ?? fontFamily;
  }

  if (fontFamily === 'mono') {
    return messages.reader.fontOptions[2] ?? fontFamily;
  }

  return messages.reader.fontOptions[0] ?? fontFamily;
}

function getBackgroundClassName(backgroundColor: string) {
  if (backgroundColor === 'warm') {
    return 'border-border-subtle bg-surface-reader-warm';
  }

  if (backgroundColor === 'dark') {
    return 'border-fg-primary bg-surface-reader-dark';
  }

  return 'border-border-subtle bg-surface-reader';
}

function getTextColorClassName(textColor: string) {
  if (textColor === 'secondary') {
    return 'bg-fg-secondary';
  }

  if (textColor === 'tertiary') {
    return 'bg-fg-tertiary';
  }

  if (textColor === 'white') {
    return 'border border-border-subtle bg-surface';
  }

  return 'bg-fg-primary';
}
