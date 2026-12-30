import type {NextSeriesBook} from '@shared/library/bookNavigation.js';
import {bookProgressPercent} from '../models/seriesContinuation';
import {messages} from '@/i18n';
import {ReaderContinuationDialog} from './ReaderContinuationDialog';

interface Props {
  book: NextSeriesBook;
  direction?: 'next' | 'previous';
  pending: boolean;
  error: string;
  dismiss: () => void;
  confirm?: () => Promise<void>;
}

export function SeriesContinuationDialog({
  book,
  direction = 'next',
  pending,
  error,
  dismiss,
  confirm,
}: Props) {
  const isPrevious = direction === 'previous';
  const number = book.volume?.number;
  const percent = bookProgressPercent(book);
  const subtitle = book.resumeChapterTitle ?? (number != null ? book.volume?.subtitle : undefined);
  const detail = [number != null ? messages.book.volumeNumber(number) : undefined, subtitle].filter(Boolean).join(' · ');
  const label = isPrevious
    ? messages.reader.previousBook
    : book.progress ? messages.book.continueReading : messages.book.startReading;

  return (
    <ReaderContinuationDialog
      question={isPrevious ? messages.reader.returnPreviousSeries : messages.reader.continueSeries}
      title={book.volume?.title || book.title}
      detail={detail}
      label={label}
      percent={percent}
      pending={pending}
      error={error}
      dismiss={dismiss}
      confirm={confirm}
    />
  );
}
