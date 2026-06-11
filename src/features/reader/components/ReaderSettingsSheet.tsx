import {useState} from 'react';

import {X} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {DropdownSelect} from '@/components/shared/DropdownSelect';
import {readerSettingsDefaults} from '@/features/reader/config/defaults';
import {messages} from '@/i18n';

interface ReaderSettingsSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ReaderSettingsSheet({
  isOpen,
  onClose,
}: ReaderSettingsSheetProps) {
  const [fontFamily, setFontFamily] = useState(messages.reader.fontOptions[0] ?? '');

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            animate={{opacity: 1}}
            className="fixed inset-0 z-[110] bg-overlay/20 backdrop-blur-sm"
            exit={{opacity: 0}}
            initial={{opacity: 0}}
            onClick={onClose}
          />

          <motion.div
            animate={{y: 0}}
            className="fixed bottom-0 left-0 right-0 z-[120] mx-auto flex max-h-[85vh] max-w-3xl flex-col rounded-t-3xl bg-surface shadow-2xl"
            drag="y"
            dragConstraints={{top: 0}}
            dragElastic={0.2}
            exit={{y: '100%'}}
            initial={{y: '100%'}}
            onDragEnd={(_event, info) => {
              if (info.offset.y > 100) {
                onClose();
              }
            }}
            transition={{type: 'spring', damping: 25, stiffness: 200}}
          >
            <div className="flex w-full cursor-grab justify-center pb-2 pt-4 active:cursor-grabbing">
              <div className="h-1.5 w-12 rounded-full bg-border-subtle" />
            </div>

            <div className="flex-1 space-y-8 overflow-y-auto px-6 pb-8">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xl font-bold text-fg-primary">{messages.reader.readingSettings}</h3>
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
                      <button className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-fg-secondary shadow-sm transition-colors hover:text-accent">
                        -
                      </button>
                      <span className="w-4 text-center text-sm font-bold">{readerSettingsDefaults.fontSize}</span>
                      <button className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-fg-secondary shadow-sm transition-colors hover:text-accent">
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
                      onChange={setFontFamily}
                      optionClassName="px-3 py-2 font-semibold"
                      options={messages.reader.fontOptions.map((option) => ({label: option, value: option}))}
                      value={fontFamily}
                      valueClassName="font-bold text-fg-primary"
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-surface-muted p-3">
                    <span className="text-sm font-medium text-fg-secondary">{messages.reader.textColor}</span>
                    <div className="flex gap-2">
                      <div className="h-6 w-6 cursor-pointer rounded-full bg-fg-primary ring-2 ring-accent ring-offset-1" />
                      <div className="h-6 w-6 cursor-pointer rounded-full bg-fg-secondary" />
                      <div className="h-6 w-6 cursor-pointer rounded-full bg-fg-tertiary" />
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-surface-muted p-3">
                    <span className="text-sm font-medium text-fg-secondary">{messages.reader.background}</span>
                    <div className="flex gap-2">
                      <div className="h-6 w-6 cursor-pointer rounded-full border border-border-subtle bg-surface-reader ring-2 ring-accent ring-offset-1" />
                      <div className="h-6 w-6 cursor-pointer rounded-full border border-border-subtle bg-surface-reader-warm" />
                      <div className="h-6 w-6 cursor-pointer rounded-full border border-fg-primary bg-surface-reader-dark" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-sm font-semibold uppercase tracking-wider text-fg-secondary">
                  {messages.reader.spacing}
                </h4>
                <div className="space-y-3">
                  {[messages.reader.line, messages.reader.paragraph, messages.reader.letter].map((label, index) => (
                    <div key={label} className="flex items-center gap-4 rounded-xl bg-surface-muted p-4">
                      <span className="w-24 text-sm font-medium text-fg-secondary">{label}</span>
                      <input
                        className="flex-1 accent-accent"
                        defaultValue={
                          index === 0
                            ? String(readerSettingsDefaults.lineSpacing)
                            : index === 1
                              ? String(readerSettingsDefaults.paragraphSpacing)
                              : String(readerSettingsDefaults.letterSpacing)
                        }
                        type="range"
                      />
                    </div>
                  ))}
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
                        <button className="flex h-7 w-7 items-center justify-center rounded-full bg-surface text-fg-secondary shadow-sm transition-colors hover:text-accent">
                          -
                        </button>
                        <span className="w-8 text-center text-xs font-bold">
                          {readerSettingsDefaults.marginSize}
                        </span>
                        <button className="flex h-7 w-7 items-center justify-center rounded-full bg-surface text-fg-secondary shadow-sm transition-colors hover:text-accent">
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
                  {messages.reader.readingStyleOptions.map((style, index) => (
                    <button
                      key={style}
                      className={`rounded-xl p-3 text-sm font-semibold transition-colors ${
                        index === readerSettingsDefaults.activeReadingStyleIndex
                          ? 'bg-accent-soft text-accent ring-1 ring-pink-200'
                          : 'bg-surface-muted text-fg-secondary hover:bg-surface'
                      }`}
                      type="button"
                    >
                      {style}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
