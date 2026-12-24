import {messages} from '@/i18n';
import {getBookCaption, type BookCaptionSource} from '../models/bookCaption';

interface BookCaptionProps extends BookCaptionSource {
  current?: boolean;
}

export function BookCaption({current = false, ...source}: BookCaptionProps) {
  const {heading, subtitle, detail} = getBookCaption(source);
  const seriesGrid = source.seriesTitle != null;
  const numberFirst = source.volume?.number != null && !seriesGrid;
  const compactFraction = current && numberFirst && !Number.isInteger(source.volume?.number);
  const headingStyle = numberFirst
    ? `whitespace-nowrap text-[13px] tabular-nums tracking-tight ${compactFraction ? 'max-sm:text-xs max-sm:tracking-tighter' : ''}`
    : seriesGrid ? 'truncate text-sm tracking-tight' : 'line-clamp-2 break-words text-sm';

  return (
    <span className="block min-w-0 text-left" title={source.title}>
      <span className={`flex min-w-0 items-start gap-1 ${numberFirst ? 'flex-wrap gap-x-0.5' : ''}`}>
        <span
          className={`min-w-0 font-semibold leading-5 text-fg-primary ${headingStyle} ${current ? '' : 'group-hover:text-accent'}`}
        >
          {heading}
        </span>
        {current && (
          <span className="mt-0.5 shrink-0 whitespace-nowrap rounded-full bg-accent-soft px-1 py-0.5 text-[10px] font-semibold leading-3 tracking-tight text-accent-strong">
            {messages.book.current}
          </span>
        )}
      </span>
      {seriesGrid && subtitle ? (
        <span className="mt-0.5 flex min-w-0 justify-between gap-2 text-xs font-medium leading-snug text-fg-secondary">
          <span className="truncate tabular-nums">{subtitle}</span>
          {detail && <span className="shrink-0 whitespace-nowrap">{detail}</span>}
        </span>
      ) : (
        <>
          {subtitle && <span className="mt-0.5 line-clamp-2 break-words text-xs font-medium leading-snug text-fg-secondary">{subtitle}</span>}
          {detail && <span className="block text-xs leading-5 text-fg-secondary">{detail}</span>}
        </>
      )}
    </span>
  );
}
