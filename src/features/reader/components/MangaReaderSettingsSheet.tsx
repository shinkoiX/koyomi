import {X} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {DropdownSelect} from '@/components/shared/DropdownSelect';
import {
  mangaReaderAppearanceRanges,
  mangaReaderBackgroundColors,
  mangaReaderPageLayoutModes,
  mangaReaderPageTurnDirections,
  mangaReaderReadingModes,
  type MangaReaderAppearanceSettingKey,
  type MangaReaderAppearanceSettings,
  type MangaReaderResolvedPageLayout,
} from '@/features/reader/config/mangaAppearanceSettings';
import type {ReaderAppearanceScope} from '@/features/reader/models/readerAppearanceSettings';
import {messages} from '@/i18n';
import {ReaderSwitchSetting} from './ReaderSwitchSetting';

interface MangaReaderSettingsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onResetSettings: () => void;
  onUpdateScope: (scope: ReaderAppearanceScope) => void;
  onUpdateSetting: <K extends MangaReaderAppearanceSettingKey>(
    key: K,
    value: MangaReaderAppearanceSettings[K],
  ) => void;
  resolvedPageLayout: MangaReaderResolvedPageLayout;
  scope: ReaderAppearanceScope;
  settings: MangaReaderAppearanceSettings;
  showDoubleClickFullscreenSetting: boolean;
}

export function MangaReaderSettingsSheet({
  isOpen,
  onClose,
  onResetSettings,
  onUpdateScope,
  onUpdateSetting,
  resolvedPageLayout,
  scope,
  settings,
  showDoubleClickFullscreenSetting,
}: MangaReaderSettingsSheetProps) {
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
                <h3 className="text-lg font-bold text-fg-primary">{messages.reader.mangaReadingSettings}</h3>
                <button
                  className="rounded-full p-2 text-fg-tertiary transition-colors hover:bg-surface-muted hover:text-fg-primary"
                  onClick={onClose}
                  type="button"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-xl bg-surface-muted p-3">
                <span className="text-sm font-medium text-fg-secondary">{messages.reader.applyTo}</span>
                <DropdownSelect
                  buttonClassName="px-3 py-2"
                  className="w-40"
                  menuClassName="right-0"
                  onChange={(value) => onUpdateScope(value as ReaderAppearanceScope)}
                  optionClassName="px-3 py-2 font-semibold"
                  options={[
                    {label: messages.reader.scopeThisBook, value: 'book'},
                    {label: messages.reader.scopeCurrentShelf, value: 'shelf'},
                    {label: messages.reader.scopeGlobal, value: 'global'},
                  ]}
                  value={scope}
                  valueClassName="font-bold text-fg-primary"
                />
              </div>

              {showDoubleClickFullscreenSetting ? (
                <ReaderSwitchSetting
                  enabled={settings.doubleClickFullscreenMode}
                  label={messages.reader.doubleClickFullscreenMode}
                  onChange={(enabled) => onUpdateSetting('doubleClickFullscreenMode', enabled)}
                />
              ) : null}

              <SheetSegmentedSetting
                label={messages.reader.pageLayoutMode}
                onChange={(value) => onUpdateSetting(
                  'pageLayoutMode',
                  value as MangaReaderAppearanceSettings['pageLayoutMode'],
                )}
                options={mangaReaderPageLayoutModes.map((pageLayoutMode, index) => ({
                  label: messages.reader.mangaPageLayoutModeOptions[index],
                  value: pageLayoutMode,
                }))}
                value={settings.pageLayoutMode}
              />

              {resolvedPageLayout === 'double' ? (
                <ReaderSwitchSetting
                  enabled={settings.doublePageIncludesCover}
                  label={messages.reader.doublePageIncludesCover}
                  onChange={(enabled) => onUpdateSetting('doublePageIncludesCover', enabled)}
                />
              ) : null}

              <SheetSegmentedSetting
                label={messages.reader.readingMode}
                onChange={(value) => onUpdateSetting('readingMode', value as MangaReaderAppearanceSettings['readingMode'])}
                options={mangaReaderReadingModes.map((readingMode, index) => ({
                  label: messages.reader.readingModeOptions[index],
                  value: readingMode,
                }))}
                value={settings.readingMode}
              />

              {settings.readingMode === 'pageTurn' ? (
                <SheetSegmentedSetting
                  label={messages.reader.pageTurnDirection}
                  onChange={(value) => onUpdateSetting(
                    'pageTurnDirection',
                    value as MangaReaderAppearanceSettings['pageTurnDirection'],
                  )}
                  options={mangaReaderPageTurnDirections.map((pageTurnDirection, index) => ({
                    label: messages.reader.pageTurnDirectionOptions[index],
                    value: pageTurnDirection,
                  }))}
                  value={settings.pageTurnDirection}
                />
              ) : null}

              <div className="space-y-4">
                <h4 className="text-sm font-semibold uppercase tracking-wider text-fg-secondary">
                  {messages.settings.appearance}
                </h4>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex items-center justify-between rounded-xl bg-surface-muted p-3">
                    <span className="text-sm font-medium text-fg-secondary">{messages.reader.background}</span>
                    <div className="flex gap-2">
                      {mangaReaderBackgroundColors.map((backgroundColor, index) => (
                        <button
                          key={backgroundColor}
                          aria-label={messages.reader.mangaBackgroundOptions[index]}
                          className={`h-7 w-7 rounded-full border transition-shadow ${
                            getMangaBackgroundClassName(backgroundColor)
                          } ${settings.backgroundColor === backgroundColor ? 'ring-2 ring-accent ring-offset-1' : ''}`}
                          onClick={() => onUpdateSetting('backgroundColor', backgroundColor)}
                          type="button"
                        />
                      ))}
                    </div>
                  </div>

                  <SheetRangeSetting
                    label={messages.reader.pageScale}
                    max={mangaReaderAppearanceRanges.pageScale.max}
                    min={mangaReaderAppearanceRanges.pageScale.min}
                    onChange={(value) => onUpdateSetting('pageScale', value)}
                    step={mangaReaderAppearanceRanges.pageScale.step}
                    suffix="%"
                    value={settings.pageScale}
                  />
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

function SheetSegmentedSetting({
  label,
  onChange,
  options,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  options: Array<{label: string; value: string}>;
  value: string;
}) {
  return (
    <div className="space-y-4">
      <h4 className="text-sm font-semibold uppercase tracking-wider text-fg-secondary">
        {label}
      </h4>
      <div className="grid grid-cols-2 gap-3">
        {options.map((option) => (
          <button
            key={option.value}
            className={`rounded-xl p-3 text-sm font-semibold transition-colors ${
              value === option.value
                ? 'bg-accent-soft text-accent ring-1 ring-accent'
                : 'bg-surface-muted text-fg-secondary hover:bg-surface'
            }`}
            onClick={() => onChange(option.value)}
            type="button"
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function SheetRangeSetting({
  label,
  max,
  min,
  onChange,
  step,
  suffix,
  value,
}: {
  label: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  step: number;
  suffix: string;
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
        <span className="w-12 text-center text-xs font-bold text-fg-primary">{value}{suffix}</span>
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

function getSteppedSettingValue(value: number, step: number, min: number, max: number, direction: -1 | 1) {
  const nextValue = Math.min(Math.max(value + step * direction, min), max);
  return Number(nextValue.toFixed(getDecimalPlaces(step)));
}

function getDecimalPlaces(value: number) {
  const [, decimalValue = ''] = String(value).split('.');
  return decimalValue.length;
}

function getMangaBackgroundClassName(backgroundColor: string) {
  if (backgroundColor === 'gray') {
    return 'border-border-subtle bg-surface-manga-gray';
  }

  if (backgroundColor === 'black') {
    return 'border-fg-primary bg-surface-manga-black';
  }

  return 'border-border-subtle bg-surface-manga-white';
}
