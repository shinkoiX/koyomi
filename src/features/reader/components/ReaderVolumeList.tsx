import {useEffect, useRef} from 'react';

import {CoverImage} from '@/components/shared/CoverImage';
import type {ReaderVolumeItem} from '@/features/library/models/types';
import {messages} from '@/i18n';

interface ReaderVolumeListProps {
  onSelectVolume: (volumeId: string) => void;
  volumes: ReaderVolumeItem[];
}

export function ReaderVolumeList({onSelectVolume, volumes}: ReaderVolumeListProps) {
  const activeItemRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    activeItemRef.current?.scrollIntoView({block: 'nearest'});
  }, [volumes]);

  return (
    <div className="space-y-1">
      {volumes.map((volume) => (
        <button
          key={volume.id}
          ref={volume.isActive ? activeItemRef : undefined}
          aria-current={volume.isActive ? 'true' : undefined}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
            volume.isActive
              ? 'bg-accent-soft text-accent'
              : 'text-fg-primary hover:bg-surface-muted'
          }`}
          onClick={() => onSelectVolume(volume.id)}
          type="button"
        >
          {volume.coverThumbnail ? (
            <span className="w-9 shrink-0 overflow-hidden rounded border border-border-subtle">
              <CoverImage
                cover={volume.coverThumbnail}
                imageClassName="aspect-[2/3] w-full object-cover"
                title={volume.title}
              />
            </span>
          ) : null}

          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="min-w-0 truncate text-sm font-semibold tabular-nums">
                {volume.title}
              </span>
              {volume.isActive ? (
                <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-accent-strong">
                  {messages.book.current}
                </span>
              ) : null}
            </span>
            {volume.subtitle ? (
              <span className="mt-0.5 block truncate text-xs text-fg-secondary">
                {volume.subtitle}
              </span>
            ) : null}
          </span>

          {volume.detail ? (
            <span className="shrink-0 text-xs font-medium tabular-nums text-fg-secondary">
              {volume.detail}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
