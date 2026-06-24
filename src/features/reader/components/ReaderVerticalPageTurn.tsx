import {ReaderPageTurn} from './ReaderPageTurn';
import type {ReaderPageTurnProps} from './ReaderPageTurnTypes';

export function ReaderVerticalPageTurn(props: Omit<ReaderPageTurnProps, 'flow'>) {
  return <ReaderPageTurn {...props} flow="vertical" />;
}
