import {useMemo, type ReactNode} from 'react';

import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';
import {useIncrementalVisibleItems} from '../hooks/useIncrementalVisibleItems';
import {CatalogGridItem} from './CatalogGridItem';

export function CollectionGrid<T extends {id: string}>({items, stateKey, renderItem}: {
  items: T[];
  stateKey: string;
  renderItem: (item: T, index: number) => ReactNode;
}) {
  const resetKey = useMemo(() => `${stateKey}:${items.map((item) => item.id).join('|')}`, [items, stateKey]);
  const {hasMore, sentinelRef, visibleItems} = useIncrementalVisibleItems({
    incrementCount: 60, initialCount: 60, items, resetKey, stateKey,
  });

  if (items.length === 0) {
    return (
      <div className={`rounded-3xl p-10 text-center ${themeClasses.panel}`}>
        <h3 className="text-xl font-semibold text-fg-primary">{messages.shelf.collectionEmptyTitle}</h3>
        <p className={`mt-3 text-sm ${themeClasses.textSecondary}`}>{messages.shelf.collectionEmptyDescription}</p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-5">
        {visibleItems.map((item, index) => (
          <CatalogGridItem key={item.id} index={index}>{renderItem(item, index)}</CatalogGridItem>
        ))}
      </div>
      {hasMore && <div ref={sentinelRef} aria-hidden="true" className="h-1" />}
    </>
  );
}
