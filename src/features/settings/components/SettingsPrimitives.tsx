import type {ComponentType, ReactNode} from 'react';

import {themeClasses} from '@/theme/tokens';

export function SectionTitle({children}: {children: ReactNode}) {
  return <h2 className="mb-2 text-2xl font-normal text-fg-primary">{children}</h2>;
}

export function SectionLabel({children}: {children: ReactNode}) {
  return <label className="block text-sm font-medium text-fg-secondary">{children}</label>;
}

export function FormField({
  label,
  defaultValue,
  type,
}: {
  label: string;
  defaultValue: string;
  type: 'text' | 'email';
}) {
  return (
    <div>
      <SectionLabel>{label}</SectionLabel>
      <input
        className="mt-2 w-full border-b border-fg-tertiary/30 bg-transparent px-1 py-3 text-base text-fg-primary outline-none transition-colors focus:border-accent"
        defaultValue={defaultValue}
        type={type}
      />
    </div>
  );
}

export function IconActionButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: ComponentType<{className?: string}>;
  label: string;
  onClick?: () => void;
}) {
  return (
    <button
      className="rounded-full p-2.5 text-fg-secondary transition-colors hover:bg-accent-soft hover:text-accent"
      onClick={onClick}
      title={label}
      type="button"
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}

export function IconOverlayButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: ComponentType<{className?: string}>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className="rounded-full bg-black/40 p-2 text-white backdrop-blur-md transition-colors hover:bg-black/60"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      title={label}
      type="button"
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

export function UploadChoicePanel({
  icon: Icon,
  title,
  description,
  withBorder = false,
}: {
  icon: ComponentType<{className?: string}>;
  title: string;
  description: string;
  withBorder?: boolean;
}) {
  return (
    <div
      className={`group relative flex flex-1 cursor-pointer flex-col items-center justify-center overflow-hidden bg-surface p-8 transition-colors duration-300 hover:bg-surface-muted ${
        withBorder ? 'border-b border-border-subtle md:border-b-0 md:border-r' : ''
      }`}
    >
      <div className="relative z-10 flex pointer-events-none flex-col items-center">
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-border-subtle bg-surface text-fg-secondary shadow-sm transition-all duration-300 group-hover:scale-110 group-hover:border-fg-primary group-hover:bg-fg-primary group-hover:text-surface">
          <Icon className="h-7 w-7" />
        </div>
        <h4 className="mb-2 text-lg font-bold text-fg-primary">{title}</h4>
        <p className={`max-w-[200px] text-center text-sm ${themeClasses.textSecondary}`}>{description}</p>
      </div>
    </div>
  );
}

export function SettingsToggleRow({
  title,
  description,
  enabled = false,
}: {
  title: string;
  description: string;
  enabled?: boolean;
}) {
  return (
    <div className="group flex cursor-pointer items-center justify-between">
      <div>
        <p className="text-sm font-medium text-fg-primary">{title}</p>
        <p className={`mt-1 text-sm ${themeClasses.textSecondary}`}>{description}</p>
      </div>
      <div
        className={`relative h-6 w-12 rounded-full shadow-inner transition-colors ${
          enabled ? 'bg-accent' : 'bg-surface-muted'
        }`}
      >
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-surface shadow-sm transition-all ${
            enabled ? 'right-1' : 'left-1'
          }`}
        />
      </div>
    </div>
  );
}
