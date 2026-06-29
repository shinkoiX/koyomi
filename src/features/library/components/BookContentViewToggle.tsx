import {LayoutGrid, List} from 'lucide-react';

import {messages} from '@/i18n';

export type BookContentView = 'covers' | 'list';

interface BookContentViewToggleProps {
  onChange: (view: BookContentView) => void;
  value: BookContentView;
}

const contentViewOptions = [
  {icon: LayoutGrid, label: messages.book.coverView, value: 'covers'},
  {icon: List, label: messages.book.listView, value: 'list'},
] satisfies Array<{
  icon: typeof LayoutGrid;
  label: string;
  value: BookContentView;
}>;

export function BookContentViewToggle({onChange, value}: BookContentViewToggleProps) {
  return (
    <div
      aria-label={messages.book.volumeViewMode}
      className="flex rounded-full border border-border-subtle bg-surface-muted p-1"
      role="group"
    >
      {contentViewOptions.map((option) => {
        const Icon = option.icon;
        const isActive = value === option.value;

        return (
          <button
            aria-label={option.label}
            aria-pressed={isActive}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
              isActive
                ? 'bg-surface text-accent shadow-sm'
                : 'text-fg-tertiary hover:bg-surface hover:text-fg-primary'
            }`}
            key={option.value}
            onClick={() => onChange(option.value)}
            title={option.label}
            type="button"
          >
            <Icon className="h-4 w-4" />
          </button>
        );
      })}
    </div>
  );
}
