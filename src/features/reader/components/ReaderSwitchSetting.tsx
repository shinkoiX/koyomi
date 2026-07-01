import {SwitchTrack} from '@/components/shared/SwitchTrack';

interface ReaderSwitchSettingProps {
  enabled: boolean;
  label: string;
  onChange: (enabled: boolean) => void;
}

export function ReaderSwitchSetting({enabled, label, onChange}: ReaderSwitchSettingProps) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl bg-surface-muted p-3">
      <span className="text-sm font-medium text-fg-secondary">{label}</span>
      <button
        aria-label={label}
        aria-pressed={enabled}
        className="inline-flex shrink-0"
        onClick={() => onChange(!enabled)}
        title={label}
        type="button"
      >
        <SwitchTrack enabled={enabled} />
      </button>
    </div>
  );
}
