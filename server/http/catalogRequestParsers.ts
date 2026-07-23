export function parseCoverBatchCount(
  value: unknown,
  options: {defaultCount: number; maxCount: number},
): {success: true; count: number} | {success: false; error: string} {
  if (value === undefined) {
    return {success: true, count: options.defaultCount};
  }

  const count = typeof value === 'string' ? Number.parseInt(value, 10) : Number.NaN;

  if (!Number.isInteger(count) || count < 1 || count > options.maxCount) {
    return {success: false, error: `Cover count must be between 1 and ${options.maxCount}.`};
  }

  return {success: true, count};
}

export function parseExcludedCoverQuery(value: unknown) {
  const values = Array.isArray(value) ? value : [value];
  const covers: string[] = [];

  for (const item of values) {
    if (typeof item !== 'string') {
      continue;
    }

    const cover = item.trim();

    if (cover && !covers.includes(cover)) {
      covers.push(cover);
    }
  }

  return covers;
}
