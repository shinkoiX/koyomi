import {useEffect, useRef, useState} from 'react';

import {ChevronDown} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

export interface DropdownSelectOption {
  label: string;
  value: string;
}

interface DropdownSelectProps {
  buttonClassName?: string;
  className?: string;
  disabled?: boolean;
  menuClassName?: string;
  onChange: (value: string) => void;
  optionClassName?: string;
  options: readonly DropdownSelectOption[];
  placeholder?: string;
  value: string;
  valueClassName?: string;
}

export function DropdownSelect({
  buttonClassName = '',
  className = '',
  disabled = false,
  menuClassName = '',
  onChange,
  optionClassName = '',
  options,
  placeholder = '',
  value,
  valueClassName = '',
}: DropdownSelectProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const selectedOption = options.find((option) => option.value === value);
  const selectedLabel = selectedOption?.label ?? placeholder;

  useEffect(() => {
    if (disabled) {
      setIsOpen(false);
    }
  }, [disabled]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function closeOnOutsidePointerDown(event: globalThis.PointerEvent) {
      if (rootRef.current?.contains(event.target as Node)) {
        return;
      }

      setIsOpen(false);
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    window.addEventListener('pointerdown', closeOnOutsidePointerDown);
    window.addEventListener('keydown', closeOnEscape);

    return () => {
      window.removeEventListener('pointerdown', closeOnOutsidePointerDown);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen]);

  return (
    <div className={`relative ${className}`.trim()} ref={rootRef}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className={`flex w-full items-center justify-between rounded-xl border bg-surface-muted px-4 py-3 text-left text-sm transition-all focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-60 ${
          isOpen ? 'border-accent bg-surface' : 'border-border-subtle'
        } ${buttonClassName}`.trim()}
        disabled={disabled}
        onClick={() => setIsOpen((current) => !current)}
        type="button"
      >
        <span className={`min-w-0 truncate text-fg-primary ${valueClassName}`.trim()}>{selectedLabel}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-fg-tertiary transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      <AnimatePresence>
        {isOpen ? (
          <motion.div
            animate={{opacity: 1, y: 0}}
            className={`absolute z-50 mt-2 max-h-64 w-full overflow-y-auto rounded-xl border border-border-subtle bg-surface shadow-lg [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${menuClassName}`.trim()}
            exit={{opacity: 0, y: -10}}
            initial={{opacity: 0, y: -10}}
            role="listbox"
          >
            {options.map((option) => (
              <button
                aria-selected={option.value === value}
                key={option.value}
                className={`w-full px-4 py-3 text-left text-sm text-fg-primary transition-colors hover:bg-accent-soft hover:text-accent ${
                  option.value === value ? 'bg-accent-soft text-accent' : ''
                } ${optionClassName}`.trim()}
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
                role="option"
                type="button"
              >
                {option.label}
              </button>
            ))}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
