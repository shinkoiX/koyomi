import {motion} from 'motion/react';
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
  layoutId?: string;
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
  layoutId,
  panelClassName,
}: ShelfUploadDropZoneProps) {
  return (
    <motion.button
      className={`${panelClassName} group ${isActive ? '!bg-surface-muted' : ''}`}
      data-active={isActive ? 'true' : undefined}
      disabled={isDisabled}
      layout
      layoutId={layoutId}
      onClick={onClick}
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDragOver={onDragOver}
      onDrop={onDrop}
      transition={{duration: 0.35, ease: [0.22, 1, 0.36, 1]}}
      type="button"
    >
      {children}
    </motion.button>
  );
}
