import type {Key, ReactNode} from 'react';

import {motion} from 'motion/react';

import {getCatalogGridItemPresentation} from '@/features/library/models/catalogGridPresentation';

interface CatalogGridItemProps {
  children: ReactNode;
  index: number;
  key?: Key;
}

export function CatalogGridItem({
  children,
  index,
}: CatalogGridItemProps) {
  const presentation = getCatalogGridItemPresentation(index);
  const sharedProps = {
    className: 'catalog-grid-item',
    'data-catalog-grid-item': 'true',
    'data-catalog-item-animated': String(presentation.shouldAnimate),
  };

  if (!presentation.shouldAnimate) {
    return <div {...sharedProps}>{children}</div>;
  }

  return (
    <motion.div
      {...sharedProps}
      animate={{opacity: 1, y: 0}}
      initial={{opacity: 0, y: 10}}
      transition={{
        delay: presentation.animationDelaySeconds,
        duration: 0.22,
        ease: 'easeOut',
      }}
    >
      {children}
    </motion.div>
  );
}
