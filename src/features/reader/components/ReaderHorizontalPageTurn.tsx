import {ReaderPageTurn} from './ReaderPageTurn';
import type {ReaderPageTurnProps} from './ReaderPageTurnTypes';

export function ReaderHorizontalPageTurn(props: Omit<ReaderPageTurnProps, 'flow'>) {
  return <ReaderPageTurn {...props} flow="horizontal" />;
}
