import type {DragEventHandler, ReactNode} from 'react';

interface ShelfUploadDropZoneProps {
  children: ReactNode;
  isActive: boolean;
  isDisabled: boolean;
  onClick: () => void;
  onDragEnter: DragEventHandler<HTMLButtonElement>;
  onDragLeave: DragEventHandler<HTMLButtonElement>;
  onDragOver: DragEventHandler<HTMLButtonElement>;
  onDrop: DragEventHandler<HTMLButtonElement>;
  panelClassName: string;
}

export function ShelfUploadDropZone({
  children,
  isActive,
  isDisabled,
  onClick,
  onDragEnter,
  onDragLeave,
  onDragOver,
  onDrop,
  panelClassName,
}: ShelfUploadDropZoneProps) {
  return (
    <button
      className={`${panelClassName} group ${isActive ? '!bg-surface-muted' : ''}`}
      data-active={isActive ? 'true' : undefined}
      disabled={isDisabled}
      onClick={onClick}
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDragOver={onDragOver}
      onDrop={onDrop}
      type="button"
    >
      {children}
    </button>
  );
}
