import {useEffect, useRef, useState} from 'react';

import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

export function BookDescription({description}: {description?: string}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isFoldable, setIsFoldable] = useState(false);
  const measureRef = useRef<HTMLParagraphElement | null>(null);
  const text = description ?? messages.book.defaultDescription;
  const className = [
    'max-w-2xl leading-relaxed',
    themeClasses.textSecondary,
    isFoldable && !isExpanded ? 'line-clamp-4' : '',
  ].filter(Boolean).join(' ');

  useEffect(() => {
    setIsExpanded(false);
    setIsFoldable(false);
  }, [text]);

  useEffect(() => {
    const updateOverflow = () => {
      const measureElement = measureRef.current;

      if (!measureElement) {
        return;
      }

      const lineHeight = Number.parseFloat(window.getComputedStyle(measureElement).lineHeight);
      setIsFoldable(measureElement.scrollHeight > lineHeight * 5 + 1);
    };

    updateOverflow();
    window.addEventListener('resize', updateOverflow);
    return () => window.removeEventListener('resize', updateOverflow);
  }, [text]);

  return (
    <div className="relative max-w-2xl">
      <p className={className}>{text}</p>
      <p
        ref={measureRef}
        aria-hidden="true"
        className={`invisible pointer-events-none absolute left-0 top-0 w-full leading-relaxed ${themeClasses.textSecondary}`}
      >
        {text}
      </p>
      {isFoldable ? (
        <button
          className="mt-2 text-xs font-semibold text-accent transition-colors hover:text-accent-strong"
          onClick={() => setIsExpanded((current) => !current)}
          type="button"
        >
          {isExpanded ? messages.book.collapseDescription : messages.book.expandDescription}
        </button>
      ) : null}
    </div>
  );
}
