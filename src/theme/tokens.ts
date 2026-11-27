export {designTokens} from './generatedTokens';

export const themeClasses = {
  appShell:
    'min-h-screen bg-surface text-fg-primary font-sans selection:bg-accent-soft selection:text-accent-strong overflow-x-hidden',
  pageContainer:
    'mx-auto max-w-[var(--koyomi-size-page-max-width)] px-[var(--koyomi-spacing-page-horizontal)] py-[var(--koyomi-spacing-page-vertical)]',
  panel: 'border border-border-subtle bg-surface shadow-sm',
  panelMuted: 'border border-border-subtle bg-surface-muted',
  dialogBackdrop: 'fixed inset-0 z-[100] flex items-center justify-center bg-overlay/40 p-4 backdrop-blur-sm',
  dialogBackdropStrong:
    'fixed inset-0 z-[110] flex items-center justify-center bg-overlay/50 p-4 backdrop-blur-sm',
  dialogPanel:
    'max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl bg-surface p-8 shadow-2xl',
  dialogWidePanel:
    'max-h-[calc(100vh-2rem)] w-full max-w-xl overflow-hidden rounded-3xl bg-surface shadow-2xl',
  primaryButton:
    'bg-fg-primary text-surface transition-colors hover:bg-accent shadow-sm',
  secondaryButton:
    'bg-surface-muted text-fg-primary transition-colors hover:bg-surface',
  formInput:
    'w-full rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-sm outline-none transition-all focus:bg-surface focus:ring-2 focus:ring-accent',
  controlButton:
    'rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-sm font-medium text-fg-primary transition-colors hover:bg-surface',
  controlButtonCompact:
    'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-border-subtle bg-surface-muted px-4 py-2 text-sm font-medium text-fg-primary transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50',
  controlButtonPrimaryCompact:
    'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-fg-primary px-4 py-2 text-sm font-medium text-surface transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50',
  floatingMenuTrigger:
    'bg-surface/70 text-fg-primary backdrop-blur-sm transition-colors hover:bg-surface/90 hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent',
  floatingPanel:
    'border border-border-strong bg-surface-muted shadow-2xl shadow-fg-primary/10',
  dialogActionPrimary:
    'rounded-full bg-fg-primary px-6 py-2.5 text-sm font-medium text-surface shadow-md transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-60',
  dialogActionSecondary:
    'rounded-full px-6 py-2.5 text-sm font-medium text-fg-secondary transition-colors hover:bg-surface-muted',
  dialogActionDanger:
    'inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium text-danger transition-colors hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-60',
  noticeDanger: 'rounded-2xl border border-danger-border bg-danger-soft px-4 py-3 text-sm text-danger',
  noticeSuccess: 'rounded-2xl border border-success-border bg-success-soft px-4 py-4 text-sm text-success',
  noticeMuted:
    'rounded-2xl border border-border-subtle bg-surface-muted px-4 py-6 text-sm text-fg-secondary',
  statusBadge: 'rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold text-fg-secondary',
  accentLink: 'text-accent transition-colors hover:text-accent-strong',
  errorText: 'text-danger',
  textSecondary: 'text-fg-secondary',
  textTertiary: 'text-fg-tertiary',
} as const;

export interface DefaultBookCoverPaletteTokens {
  backgroundColor: string;
  foregroundColor: string;
  ruleColor: string;
  spineColor: string;
}

export const defaultBookCoverPaletteTokens: DefaultBookCoverPaletteTokens[] = [
  {
    backgroundColor: 'var(--color-default-cover-walnut-background)',
    foregroundColor: 'var(--color-default-cover-walnut-foreground)',
    ruleColor: 'var(--color-default-cover-walnut-rule)',
    spineColor: 'var(--color-default-cover-walnut-spine)',
  },
  {
    backgroundColor: 'var(--color-default-cover-forest-background)',
    foregroundColor: 'var(--color-default-cover-forest-foreground)',
    ruleColor: 'var(--color-default-cover-forest-rule)',
    spineColor: 'var(--color-default-cover-forest-spine)',
  },
  {
    backgroundColor: 'var(--color-default-cover-ink-background)',
    foregroundColor: 'var(--color-default-cover-ink-foreground)',
    ruleColor: 'var(--color-default-cover-ink-rule)',
    spineColor: 'var(--color-default-cover-ink-spine)',
  },
  {
    backgroundColor: 'var(--color-default-cover-rose-background)',
    foregroundColor: 'var(--color-default-cover-rose-foreground)',
    ruleColor: 'var(--color-default-cover-rose-rule)',
    spineColor: 'var(--color-default-cover-rose-spine)',
  },
  {
    backgroundColor: 'var(--color-default-cover-ochre-background)',
    foregroundColor: 'var(--color-default-cover-ochre-foreground)',
    ruleColor: 'var(--color-default-cover-ochre-rule)',
    spineColor: 'var(--color-default-cover-ochre-spine)',
  },
  {
    backgroundColor: 'var(--color-default-cover-slate-background)',
    foregroundColor: 'var(--color-default-cover-slate-foreground)',
    ruleColor: 'var(--color-default-cover-slate-rule)',
    spineColor: 'var(--color-default-cover-slate-spine)',
  },
  {
    backgroundColor: 'var(--color-default-cover-clay-background)',
    foregroundColor: 'var(--color-default-cover-clay-foreground)',
    ruleColor: 'var(--color-default-cover-clay-rule)',
    spineColor: 'var(--color-default-cover-clay-spine)',
  },
  {
    backgroundColor: 'var(--color-default-cover-indigo-background)',
    foregroundColor: 'var(--color-default-cover-indigo-foreground)',
    ruleColor: 'var(--color-default-cover-indigo-rule)',
    spineColor: 'var(--color-default-cover-indigo-spine)',
  },
];
