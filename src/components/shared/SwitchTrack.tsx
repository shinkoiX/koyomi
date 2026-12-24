interface SwitchTrackProps {
  enabled: boolean;
}

export function SwitchTrack({enabled}: SwitchTrackProps) {
  return (
    <span
      className={`relative block h-6 w-12 shrink-0 rounded-full shadow-inner transition-colors ${
        enabled ? 'bg-accent-vivid' : 'bg-surface-muted'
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
