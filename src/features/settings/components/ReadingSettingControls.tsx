import {SectionLabel, SettingsSwitch} from './SettingsPrimitives';

export function SwitchSetting({
  disabled,
  enabled,
  label,
  onToggle,
}: {
  disabled: boolean;
  enabled: boolean;
  label: string;
  onToggle: (enabled: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <SectionLabel>{label}</SectionLabel>
      <SettingsSwitch
        disabled={disabled}
        enabled={enabled}
        label={label}
        onToggle={onToggle}
      />
    </div>
  );
}

export function RangeSetting({
  disabled,
  label,
  max,
  min,
  onChange,
  step,
  suffix = '',
  value,
}: {
  disabled: boolean;
  label: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  step: number;
  suffix?: string;
  value: number;
}) {
  const previousValue = getSteppedSettingValue(value, step, min, max, -1);
  const nextValue = getSteppedSettingValue(value, step, min, max, 1);

  return (
    <div className="flex items-center justify-between gap-4">
      <SectionLabel>{label}</SectionLabel>
      <div className="flex items-center gap-3">
        <button
          className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-muted text-fg-secondary transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
          disabled={disabled || value <= min}
          onClick={() => onChange(previousValue)}
          type="button"
        >
          -
        </button>
        <span className="w-12 text-center text-sm font-semibold text-fg-primary">{value}{suffix}</span>
        <button
          className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-muted text-fg-secondary transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
          disabled={disabled || value >= max}
          onClick={() => onChange(nextValue)}
          type="button"
        >
          +
        </button>
      </div>
    </div>
  );
}

export function getSteppedSettingValue(
  value: number,
  step: number,
  min: number,
  max: number,
  direction: -1 | 1,
) {
  const nextValue = Math.min(Math.max(value + step * direction, min), max);
  return Number(nextValue.toFixed(getDecimalPlaces(step)));
}

function getDecimalPlaces(value: number) {
  const [, decimalValue = ''] = String(value).split('.');
  return decimalValue.length;
}
