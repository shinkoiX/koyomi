import {useEffect, useRef, useState} from 'react';

import {Bot, Check, ChevronDown} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

import {messages} from '@/i18n';

interface ReaderTranslationModelSelectProps {
  modelOptions: string[];
  onModelChange: (model: string) => void;
  selectedModel: string;
}

export function ReaderTranslationModelSelect({
  modelOptions,
  onModelChange,
  selectedModel,
}: ReaderTranslationModelSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen]);

  if (modelOptions.length === 0) {
    return null;
  }

  return (
    <div ref={containerRef} className="relative" data-reader-translation-ui="true">
      <button
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={messages.reader.selection.translationModel}
        className="inline-flex h-8 max-w-44 items-center gap-1.5 rounded-full border border-border-subtle bg-surface-muted px-2.5 text-xs font-medium text-fg-secondary transition-colors hover:border-border-strong hover:text-fg-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        onClick={() => setIsOpen((open) => !open)}
        type="button"
      >
        <Bot className="h-3.5 w-3.5 shrink-0 text-fg-tertiary" />
        <span className="truncate">{selectedModel || modelOptions[0]}</span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 text-fg-tertiary transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {isOpen ? (
          <motion.div
            animate={{opacity: 1, y: 0, scale: 1}}
            className="reader-translation-model-menu rounded-xl border border-border-strong bg-surface p-1 shadow-lg"
            exit={{opacity: 0, y: -4, scale: 0.98}}
            initial={{opacity: 0, y: -4, scale: 0.98}}
            role="listbox"
            transition={{duration: 0.14, ease: 'easeOut'}}
          >
            <div className="reader-translation-scroll max-h-60 overflow-y-auto">
              {modelOptions.map((model) => {
                const isSelected = model === selectedModel;

                return (
                  <button
                    key={model}
                    aria-selected={isSelected}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                      isSelected
                        ? 'bg-surface-muted font-medium text-fg-primary'
                        : 'text-fg-secondary hover:bg-surface-muted hover:text-fg-primary'
                    }`}
                    onClick={() => {
                      setIsOpen(false);

                      if (!isSelected) {
                        onModelChange(model);
                      }
                    }}
                    role="option"
                    type="button"
                  >
                    <span className="min-w-0 truncate">{model}</span>
                    {isSelected ? <Check className="h-3.5 w-3.5 shrink-0 text-accent" /> : null}
                  </button>
                );
              })}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
