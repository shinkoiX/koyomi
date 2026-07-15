import {Check} from 'lucide-react';

import {messages} from '@/i18n';

interface BookCompletionBadgeProps {
  className?: string;
  isCompleted?: boolean;
  isPending?: boolean;
  onToggle?: () => void;
}

export function BookCompletionBadge({
  className = '',
  isCompleted = true,
  isPending = false,
  onToggle,
}: BookCompletionBadgeProps) {
  const stateClassName = isCompleted
    ? 'border-success-border bg-success-soft text-success'
    : 'border-border-subtle bg-surface/90 text-fg-tertiary';
  const sharedClassName = `inline-flex h-7 w-7 items-center justify-center rounded-full border shadow-sm ${stateClassName} ${className}`;
  const icon = <Check aria-hidden="true" className="h-4 w-4" strokeWidth={3} />;

  if (onToggle) {
    const actionLabel = isCompleted ? messages.book.markAsNotCompleted : messages.book.markAsCompleted;

    return (
      <button
        aria-busy={isPending}
        aria-label={actionLabel}
        aria-pressed={isCompleted}
        className={`${sharedClassName} cursor-pointer transition-colors hover:border-accent hover:text-accent focus:outline-none focus:ring-2 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-60`}
        disabled={isPending}
        onClick={onToggle}
        title={actionLabel}
        type="button"
      >
        {icon}
      </button>
    );
  }

  return (
    <span
      aria-label={messages.book.completed}
      className={sharedClassName}
      role="img"
      title={messages.book.completed}
    >
      {icon}
    </span>
  );
}
