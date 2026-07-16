import {Lock, Unlock} from 'lucide-react';
import type {ReactNode} from 'react';

import {
  readerAppearanceRanges,
  type ReaderPageTurnMargins,
} from '@/features/reader/config/appearanceSettings';
import {messages} from '@/i18n';

import {RangeSetting} from './ReadingSettingControls';
import {SectionLabel} from './SettingsPrimitives';

export function ScrollMarginGroup({
  axis,
  disabled,
  locked,
  onToggleLock,
  onUpdate,
  title,
  values,
}: {
  axis: 'horizontal' | 'vertical';
  disabled: boolean;
  locked: boolean;
  onToggleLock: () => void;
  onUpdate: (key: 'bottom' | 'left' | 'right' | 'top', value: number) => void;
  title: string;
  values: {bottom?: number; left?: number; right?: number; top?: number};
}) {
  const controls = axis === 'horizontal'
    ? [
      {key: 'left' as const, label: messages.reader.marginLeft, value: values.left!},
      {key: 'right' as const, label: messages.reader.marginRight, value: values.right!},
    ]
    : [
      {key: 'top' as const, label: messages.reader.marginTop, value: values.top!},
      {key: 'bottom' as const, label: messages.reader.marginBottom, value: values.bottom!},
    ];
  const range = axis === 'horizontal'
    ? readerAppearanceRanges.horizontalMargin
    : readerAppearanceRanges.verticalMargin;

  return (
    <MarginGroup
      lockButtons={(
        <MarginLockButton
          axis={axis}
          disabled={disabled}
          isLocked={locked}
          onClick={onToggleLock}
        />
      )}
      title={title}
    >
      {controls.map((control) => (
        <div key={control.key}>
          <RangeSetting
            disabled={disabled}
            label={control.label}
            max={range.max}
            min={range.min}
            onChange={(value) => onUpdate(control.key, value)}
            step={range.step}
            value={control.value}
          />
        </div>
      ))}
    </MarginGroup>
  );
}

export function PageTurnMarginGroup({
  disabled,
  margins,
  onToggleHorizontalLock,
  onToggleVerticalLock,
  onUpdateHorizontal,
  onUpdateVertical,
  primaryAxis,
  title,
}: {
  disabled: boolean;
  margins: ReaderPageTurnMargins;
  onToggleHorizontalLock: () => void;
  onToggleVerticalLock: () => void;
  onUpdateHorizontal: (key: 'left' | 'right', value: number) => void;
  onUpdateVertical: (key: 'bottom' | 'top', value: number) => void;
  primaryAxis: 'horizontal' | 'vertical';
  title: string;
}) {
  const horizontalControls = (
    <>
      <RangeSetting
        disabled={disabled}
        label={messages.reader.marginLeft}
        {...readerAppearanceRanges.horizontalMargin}
        onChange={(value) => onUpdateHorizontal('left', value)}
        value={margins.left}
      />
      <RangeSetting
        disabled={disabled}
        label={messages.reader.marginRight}
        {...readerAppearanceRanges.horizontalMargin}
        onChange={(value) => onUpdateHorizontal('right', value)}
        value={margins.right}
      />
    </>
  );
  const verticalControls = (
    <>
      <RangeSetting
        disabled={disabled}
        label={messages.reader.marginTop}
        {...readerAppearanceRanges.verticalMargin}
        onChange={(value) => onUpdateVertical('top', value)}
        value={margins.top}
      />
      <RangeSetting
        disabled={disabled}
        label={messages.reader.marginBottom}
        {...readerAppearanceRanges.verticalMargin}
        onChange={(value) => onUpdateVertical('bottom', value)}
        value={margins.bottom}
      />
    </>
  );

  return (
    <MarginGroup
      lockButtons={(
        <>
          <MarginLockButton
            axis="horizontal"
            disabled={disabled}
            isLocked={margins.horizontalLocked}
            onClick={onToggleHorizontalLock}
          />
          <MarginLockButton
            axis="vertical"
            disabled={disabled}
            isLocked={margins.verticalLocked}
            onClick={onToggleVerticalLock}
          />
        </>
      )}
      title={title}
    >
      {primaryAxis === 'vertical' ? verticalControls : horizontalControls}
      {primaryAxis === 'vertical' ? horizontalControls : verticalControls}
    </MarginGroup>
  );
}

function MarginGroup({
  children,
  lockButtons,
  title,
}: {
  children: ReactNode;
  lockButtons: ReactNode;
  title: string;
}) {
  return (
    <div className="space-y-4 rounded-lg border border-border-subtle p-4">
      <div className="flex items-center justify-between gap-4">
        <SectionLabel>{title}</SectionLabel>
        <div className="flex items-center gap-2">{lockButtons}</div>
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function MarginLockButton({
  axis,
  disabled,
  isLocked,
  onClick,
}: {
  axis: 'horizontal' | 'vertical';
  disabled: boolean;
  isLocked: boolean;
  onClick: () => void;
}) {
  const title = axis === 'horizontal'
    ? isLocked ? messages.reader.unlockHorizontalMargins : messages.reader.lockHorizontalMargins
    : isLocked ? messages.reader.unlockVerticalMargins : messages.reader.lockVerticalMargins;

  return (
    <button
      className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
        isLocked
          ? 'bg-accent-soft text-accent'
          : 'bg-surface-muted text-fg-secondary hover:text-accent'
      }`}
      disabled={disabled}
      onClick={onClick}
      title={title}
      type="button"
    >
      {isLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
    </button>
  );
}
