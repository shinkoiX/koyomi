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
      <div className="flex h-48 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50/50">
        <Icon className="mb-3 h-8 w-8 text-gray-400" />
        <p className="mb-4 text-sm font-medium text-gray-500">{title}</p>
        <button
          className="rounded-full border border-gray-200 bg-white px-6 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition-all hover:border-pink-300 hover:bg-pink-50 hover:text-pink-600"
          onClick={onAction}
          type="button"
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
}
