import type {ReaderAppearanceSettings, ReaderColorTheme} from '../config/appearanceSettings';

interface TextChoice {
  id: ReaderColorTheme;
  color: string;
}

const lightChoices: TextChoice[] = [
  {id: 'primary', color: 'var(--color-reader-text)'},
  {id: 'secondary', color: 'var(--color-fg-secondary)'},
  {id: 'tertiary', color: 'var(--color-fg-tertiary)'},
];
const darkChoices: TextChoice[] = [
  {id: 'white', color: 'var(--color-surface)'},
  {id: 'secondary', color: 'var(--color-border-strong)'},
  {id: 'tertiary', color: 'var(--color-reader-text-muted-dark)'},
];

export function getReaderTextPalette({backgroundColor, textColor}: Pick<ReaderAppearanceSettings, 'backgroundColor' | 'textColor'>) {
  const choices = backgroundColor === 'dark' ? darkChoices : lightChoices;
  const selected = choices.find((choice) => choice.id === textColor) ?? choices[0];
  return {choices, selected};
}
