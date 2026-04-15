export const themeClasses = {
  appShell:
    'min-h-screen bg-surface text-fg-primary font-sans selection:bg-accent-soft selection:text-accent-strong overflow-x-hidden',
  pageContainer: 'mx-auto max-w-5xl px-6 py-12',
  panel: 'border border-border-subtle bg-surface shadow-sm',
  panelMuted: 'border border-border-subtle bg-surface-muted',
  primaryButton:
    'bg-fg-primary text-surface transition-colors hover:bg-accent shadow-sm',
  secondaryButton:
    'bg-surface-muted text-fg-primary transition-colors hover:bg-surface',
  accentLink: 'text-accent transition-colors hover:text-accent-strong',
  textSecondary: 'text-fg-secondary',
  textTertiary: 'text-fg-tertiary',
} as const;
