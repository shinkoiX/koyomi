import type {BookChapter} from './readerTypes';

type Volume = Pick<BookChapter, 'id' | 'volume' | 'isCompleted'>;

export function volumeBatch(volumes: Volume[], volumeId: string) {
  const end = volumes.findIndex((volume) => volume.id === volumeId);
  if (end < 1) return null;

  const through = volumes.slice(0, end + 1);
  const numbers = through.map((item) => item.volume?.number);
  const sequential = numbers.every((value, index) => {
    const previous = numbers[index - 1];
    return value != null && (index === 0 || value === previous + 0.5 ||
      (Number.isInteger(previous) && value === previous + 1));
  });
  return {
    count: through.length,
    range: sequential ? numbers[0] + '–' + numbers[end] : null,
    canMark: through.some((volume) => !volume.isCompleted),
    canClear: through.some((volume) => volume.isCompleted),
  };
}
