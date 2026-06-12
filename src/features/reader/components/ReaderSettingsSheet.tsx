import {X} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {DropdownSelect} from '@/components/shared/DropdownSelect';
import {
  getTextColorForBackground,
  readerAppearanceRanges,
  readerBackgroundThemes,
  readerColorThemes,
  readerFontFamilies,
  readerReadingStyles,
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
          />

          <motion.div
            animate={{y: 0}}
            className="fixed bottom-0 left-0 right-0 z-[120] mx-auto flex h-[45vh] min-h-80 max-w-2xl flex-col rounded-t-2xl bg-surface shadow-2xl"
            exit={{y: '100%'}}
            initial={{y: '100%'}}
            transition={{type: 'spring', damping: 25, stiffness: 200}}
          >
            <div className="flex-1 space-y-6 overflow-y-auto px-5 pb-6 pt-5">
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
                  {messages.reader.margins}
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  {messages.reader.marginOptions.map((margin) => (
                    <div key={margin} className="flex items-center justify-between rounded-xl bg-surface-muted p-3">
                      <span className="text-sm font-medium text-fg-secondary">{margin}</span>
                      <div className="flex items-center gap-2">
                        <button
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-surface text-fg-secondary shadow-sm transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                          disabled={settings.contentWidth <= readerAppearanceRanges.contentWidth.min}
                          onClick={() => onUpdateSetting('contentWidth', settings.contentWidth - readerAppearanceRanges.contentWidth.step)}
                          type="button"
                        >
                          -
                        </button>
                        <span className="w-8 text-center text-xs font-bold">
                          {settings.contentWidth}
                        </span>
                        <button
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-surface text-fg-secondary shadow-sm transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                          disabled={settings.contentWidth >= readerAppearanceRanges.contentWidth.max}
                          onClick={() => onUpdateSetting('contentWidth', settings.contentWidth + readerAppearanceRanges.contentWidth.step)}
                          type="button"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-sm font-semibold uppercase tracking-wider text-fg-secondary">
                  {messages.reader.readingStyle}
                </h4>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {readerReadingStyles.map((readingStyle, index) => (
                    <button
                      key={readingStyle}
                      className={`rounded-xl p-3 text-sm font-semibold transition-colors ${
                        settings.readingStyle === readingStyle
                          ? 'bg-accent-soft text-accent ring-1 ring-pink-200'
                          : 'bg-surface-muted text-fg-secondary hover:bg-surface'
                      }`}
                      onClick={() => onUpdateSetting('readingStyle', readingStyle)}
                      type="button"
                    >
                      {messages.reader.readingStyleOptions[index]}
                    </button>
                  ))}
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
  return (
    <div className="flex items-center gap-4 rounded-xl bg-surface-muted p-4">
      <span className="w-24 text-sm font-medium text-fg-secondary">{label}</span>
      <input
        className="flex-1 accent-accent"
        max={max}
        min={min}
        onChange={(event) => onChange(Number(event.target.value))}
        step={step}
        type="range"
        value={value}
      />
      <span className="w-10 text-right text-xs font-bold text-fg-primary">{value}</span>
    </div>
  );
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
