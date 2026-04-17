const naturalTextCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});

export function compareNaturalText(left: string, right: string) {
  return naturalTextCollator.compare(left, right);
}
