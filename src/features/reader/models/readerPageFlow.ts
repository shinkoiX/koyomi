export type ReaderPageFlow = 'horizontal' | 'vertical';
export type ReaderPagePosition = 'first' | 'last' | 'keep';

export function getReaderPageFlowSign(flow: ReaderPageFlow) {
  return flow === 'vertical' ? 1 : -1;
}
