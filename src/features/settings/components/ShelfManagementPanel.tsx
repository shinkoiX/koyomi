import {useLayoutEffect, useRef, useState} from 'react';

import {Plus, RefreshCw} from 'lucide-react';

import {messages} from '@/i18n';
import type {ScanFeedback, ShelfListItem} from '@/features/settings/models/shelfManagement';

import {AddFirstShelfHint} from './AddFirstShelfHint';
import {IconActionButton, InlineNotice, SectionTitle} from './SettingsPrimitives';
import {ShelfGrid} from './ShelfGrid';

interface ShelfManagementPanelProps {
  canScanShelves: boolean;
  hasUnsupportedShelves: boolean;
  isScanningShelves: boolean;
  onScanShelves: () => void;
  shelves: ShelfListItem[];
  onCreateShelf: () => void;
  onOpenSettings: (shelfId: string) => void;
  onOpenUpload: (shelfId: string) => void;
  scanFeedback: ScanFeedback | null;
}

export function ShelfManagementPanel({
  canScanShelves,
  hasUnsupportedShelves,
  isScanningShelves,
  onScanShelves,
  shelves,
  onCreateShelf,
  onOpenSettings,
  onOpenUpload,
  scanFeedback,
}: ShelfManagementPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const hintAreaRef = useRef<HTMLDivElement>(null);
  const createButtonAnchorRef = useRef<HTMLDivElement>(null);
  const [createButtonCenter, setCreateButtonCenter] = useState<{x: number; y: number} | null>(null);
  const [panelWidth, setPanelWidth] = useState<number | null>(null);
  const isEmpty = shelves.length === 0;

  useLayoutEffect(() => {
    const panelElement = panelRef.current;
    const hintAreaElement = hintAreaRef.current;
    const buttonAnchorElement = createButtonAnchorRef.current;

    if (!panelElement || !hintAreaElement || !buttonAnchorElement) {
      return;
    }

    const updateCreateButtonCenter = () => {
      const hintAreaRect = hintAreaElement.getBoundingClientRect();
      const buttonRect = buttonAnchorElement.getBoundingClientRect();

      setPanelWidth(hintAreaRect.width);
      setCreateButtonCenter({
        x: buttonRect.left - hintAreaRect.left + buttonRect.width / 2,
        y: buttonRect.top - hintAreaRect.top + buttonRect.height / 2,
      });
    };

    updateCreateButtonCenter();

    const resizeObserver = new ResizeObserver(() => {
      updateCreateButtonCenter();
    });

    resizeObserver.observe(panelElement);
    resizeObserver.observe(hintAreaElement);
    resizeObserver.observe(buttonAnchorElement);
    window.addEventListener('resize', updateCreateButtonCenter);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateCreateButtonCenter);
    };
  }, []);

  return (
    <div ref={panelRef} className="space-y-8">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <SectionTitle>{messages.settings.shelvesTitle}</SectionTitle>
        <div className="flex gap-2">
          <div ref={createButtonAnchorRef}>
            <IconActionButton icon={Plus} label="Add shelf" onClick={onCreateShelf} />
          </div>
          <IconActionButton
            disabled={!canScanShelves || isScanningShelves}
            icon={RefreshCw}
            iconClassName={isScanningShelves ? 'animate-spin' : undefined}
            label={messages.settings.shelfScan.allAction}
            onClick={onScanShelves}
          />
        </div>
      </div>

      {scanFeedback ? <InlineNotice tone={scanFeedback.tone}>{scanFeedback.message}</InlineNotice> : null}
      {hasUnsupportedShelves ? (
        <InlineNotice tone="muted">{messages.settings.shelfScan.allUnsupportedHint}</InlineNotice>
      ) : null}

      {isEmpty ? (
        <div ref={hintAreaRef}>
          <AddFirstShelfHint
            containerWidth={panelWidth}
            targetX={createButtonCenter?.x ?? null}
            targetY={createButtonCenter?.y ?? null}
          />
        </div>
      ) : (
        <ShelfGrid onOpenSettings={onOpenSettings} onOpenUpload={onOpenUpload} shelves={shelves} />
      )}
    </div>
  );
}
