import type {NextSeriesBook} from '@shared/library/bookNavigation.js';
import {bookProgressPercent} from '../models/seriesContinuation';
import {messages} from '@/i18n';
import {ReaderContinuationDialog} from './ReaderContinuationDialog';

interface Props {
  book: NextSeriesBook;
  pending: boolean;
  error: string;
  dismiss: () => void;
  confirm?: () => Promise<void>;
}

export function SeriesContinuationDialog({book, pending, error, dismiss, confirm}: Props) {
  const number = book.volume?.number;
  const percent = bookProgressPercent(book);
  const subtitle = book.resumeChapterTitle ?? (number != null ? book.volume?.subtitle : undefined);
  const detail = [number != null ? messages.book.volumeNumber(number) : undefined, subtitle].filter(Boolean).join(' · ');
  const label = book.isCompleted ? messages.reader.startOver
    : book.progress ? messages.book.continueReading : messages.book.startReading;

  return (
    <ReaderContinuationDialog
      question={messages.reader.continueSeries}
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
