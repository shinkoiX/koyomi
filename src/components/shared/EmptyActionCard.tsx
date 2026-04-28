import type {ComponentType} from 'react';

interface EmptyActionCardProps {
  actionLabel: string;
  icon: ComponentType<{className?: string}>;
  onAction: () => void;
  title: string;
}

export function EmptyActionCard({
  actionLabel,
  icon: Icon,
  onAction,
  title,
}: EmptyActionCardProps) {
  return (
    <div className="flex w-full items-center justify-center">
      <div className="flex h-48 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border-subtle bg-surface-muted/50">
        <Icon className="mb-3 h-8 w-8 text-fg-tertiary" />
        <p className="mb-4 text-sm font-medium text-fg-secondary">{title}</p>
        <button
          className="rounded-full border border-border-subtle bg-surface px-6 py-2.5 text-sm font-semibold text-fg-secondary shadow-sm transition-all hover:border-accent-soft hover:bg-accent-soft hover:text-accent"
          onClick={onAction}
          type="button"
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
}
