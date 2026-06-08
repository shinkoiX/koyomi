import {useState} from 'react';
import type {ComponentType, ReactNode} from 'react';

import {AnimatePresence, motion} from 'motion/react';
import {ChevronDown} from 'lucide-react';

import type {ShelfBookType} from '@/features/library/models/types';
import {getShelfBookTypeLabel} from '@/features/settings/models/shelfManagement';
import {messages} from '@/i18n';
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
  disabled = false,
  icon: Icon,
  iconClassName,
  label,
  onClick,
}: {
  disabled?: boolean;
  icon: ComponentType<{className?: string}>;
  iconClassName?: string;
  label: string;
  onClick?: () => void;
}) {
  return (
    <button
      className={`rounded-full p-2.5 transition-colors ${
        disabled
          ? 'cursor-not-allowed text-fg-tertiary'
          : 'text-fg-secondary hover:bg-accent-soft hover:text-accent'
      }`}
      disabled={disabled}
      onClick={onClick}
      title={label}
      type="button"
    >
      <Icon className={`h-5 w-5 ${iconClassName ?? ''}`.trim()} />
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
      className="rounded-full bg-overlay/40 p-2 text-surface backdrop-blur-md transition-colors hover:bg-overlay/60"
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

export function InlineNotice({
  children,
  tone = 'danger',
}: {
  children: ReactNode;
  tone?: 'danger' | 'muted' | 'success';
}) {
  const className =
    tone === 'success'
      ? themeClasses.noticeSuccess
      : tone === 'muted'
        ? themeClasses.noticeMuted
        : themeClasses.noticeDanger;

  return <div className={className}>{children}</div>;
}

export function PathBrowseField({
  label,
  onBrowse,
  onChange,
  placeholder,
  value,
}: {
  label: string;
  onBrowse: () => void;
  onChange: (value: string) => void;
  placeholder: string;
  value: string;
}) {
  return (
    <div>
      <SectionLabel>{label}</SectionLabel>
      <div className="mt-2 flex gap-3">
        <input
          className={`${themeClasses.formInput} min-w-0 flex-1`}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          type="text"
          value={value}
        />
        <button
          className={themeClasses.controlButton}
          onClick={onBrowse}
          type="button"
        >
          {messages.common.browse}
        </button>
      </div>
    </div>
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
  disabled = false,
  enabled = false,
  onChange,
}: {
  title: string;
  description: string;
  disabled?: boolean;
  enabled?: boolean;
  onChange?: (enabled: boolean) => void;
}) {
  return (
    <button
      aria-pressed={enabled}
      className={`group flex w-full items-center justify-between gap-4 text-left ${
        disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
      }`}
      disabled={disabled}
      onClick={() => onChange?.(!enabled)}
      type="button"
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-fg-primary">{title}</p>
        <p className={`mt-1 text-sm ${themeClasses.textSecondary}`}>{description}</p>
      </div>
      <SettingsSwitchTrack enabled={enabled} />
    </button>
  );
}

export function SettingsSwitch({
  className = '',
  disabled = false,
  enabled,
  label,
  onToggle,
}: {
  className?: string;
  disabled?: boolean;
  enabled: boolean;
  label: string;
  onToggle: (enabled: boolean) => void;
}) {
  return (
    <button
      aria-label={label}
      aria-pressed={enabled}
      className={`inline-flex shrink-0 disabled:cursor-not-allowed disabled:opacity-60 ${className}`.trim()}
      disabled={disabled}
      onClick={() => onToggle(!enabled)}
      title={label}
      type="button"
    >
      <SettingsSwitchTrack enabled={enabled} />
    </button>
  );
}

export function SettingsSwitchTrack({enabled}: {enabled: boolean}) {
  return (
    <span
      className={`relative block h-6 w-12 shrink-0 rounded-full shadow-inner transition-colors ${
        enabled ? 'bg-accent' : 'bg-surface-muted'
      }`}
    >
      <span
        className={`absolute top-1 h-4 w-4 rounded-full bg-surface shadow-sm transition-all ${
          enabled ? 'right-1' : 'left-1'
        }`}
      />
    </span>
  );
}

export function BookTypeDropdown({
  onChange,
  options,
  value,
}: {
  onChange: (bookType: ShelfBookType) => void;
  options: readonly ShelfBookType[];
  value: ShelfBookType;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <button
        className="flex w-full items-center justify-between rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-left text-sm transition-all focus:outline-none focus:ring-2 focus:ring-accent focus:bg-surface"
        onClick={() => setIsOpen((current) => !current)}
        type="button"
      >
        <span className="text-fg-secondary">{getShelfBookTypeLabel(value)}</span>
        <ChevronDown
          className={`h-4 w-4 text-fg-tertiary transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      <AnimatePresence>
        {isOpen ? (
          <motion.div
            animate={{opacity: 1, y: 0}}
            className="absolute z-50 mt-2 w-full overflow-hidden rounded-xl border border-border-subtle bg-surface shadow-lg"
            exit={{opacity: 0, y: -10}}
            initial={{opacity: 0, y: -10}}
          >
            {options.map((option) => (
              <button
                key={option}
                className="w-full px-4 py-3 text-left text-sm text-fg-secondary transition-colors hover:bg-accent-soft hover:text-accent"
                onClick={() => {
                  onChange(option);
                  setIsOpen(false);
                }}
                type="button"
              >
                {getShelfBookTypeLabel(option)}
              </button>
            ))}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
