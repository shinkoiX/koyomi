import {useEffect, useMemo, useState} from 'react';

import {ChevronDown, ChevronRight} from 'lucide-react';

import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';
import {
  getActiveChapterGroupIds,
  groupChaptersByMajorTitle,
  type GroupableChapter,
} from '@/features/library/models/chapterGroups';


interface ChapterDirectoryListProps {
  chapters: GroupableChapter[];
  defaultExpandedGroups: 'active' | 'none';
  itemPluralLabel: string;
  onSelectChapter: (chapterId: string) => void;
  variant: 'detail' | 'drawer';
}

export function ChapterDirectoryList({
  chapters,
  defaultExpandedGroups,
  itemPluralLabel,
  onSelectChapter,
  variant,
}: ChapterDirectoryListProps) {
  const items = useMemo(() => groupChaptersByMajorTitle(chapters), [chapters]);
  const initialExpandedGroupIds = useMemo(
    () => defaultExpandedGroups === 'active' ? getActiveChapterGroupIds(items) : [],
    [defaultExpandedGroups, items],
  );
  const [expandedGroupIds, setExpandedGroupIds] = useState(() => new Set(initialExpandedGroupIds));

  useEffect(() => {
    setExpandedGroupIds(new Set(initialExpandedGroupIds));
  }, [initialExpandedGroupIds]);

  useEffect(() => {
    const activeGroupIds = getActiveChapterGroupIds(items);

    if (activeGroupIds.length === 0) {
      return;
    }

    setExpandedGroupIds((current) => {
      const next = new Set(current);

      for (const groupId of activeGroupIds) {
        next.add(groupId);
      }

      return next;
    });
  }, [items]);

  const toggleGroup = (groupId: string) => {
    setExpandedGroupIds((current) => {
      const next = new Set(current);

      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }

      return next;
    });
  };

  return (
    <div className={variant === 'detail' ? 'grid grid-cols-1 gap-x-6 gap-y-1 md:grid-cols-2' : 'space-y-1'}>
      {items.map((item) => {
        if (item.type === 'chapter') {
          return (
            <div key={item.chapter.id}>
              <ChapterButton
                chapter={item.chapter}
                onSelectChapter={onSelectChapter}
                variant={variant}
              />
            </div>
          );
        }

        const isExpanded = expandedGroupIds.has(item.id);
        const GroupIcon = isExpanded ? ChevronDown : ChevronRight;

        return (
          <section
            className={variant === 'detail' ? 'rounded-xl border border-border-subtle md:col-span-2' : ''}
            key={item.id}
          >
            <button
              aria-expanded={isExpanded}
              className={`flex w-full items-center justify-between gap-3 text-left transition-colors ${
                variant === 'detail'
                  ? 'rounded-xl px-4 py-2 hover:bg-surface-muted'
                  : 'rounded-xl px-4 py-3 text-fg-primary hover:bg-surface-muted'
              }`}
              onClick={() => toggleGroup(item.id)}
              type="button"
            >
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm font-bold text-fg-primary">{item.title}</span>
                <span className={`mt-0.5 block text-xs font-medium ${themeClasses.textSecondary}`}>
                  {item.chapters.length} {itemPluralLabel}
                </span>
              </span>
              <GroupIcon className="h-4 w-4 shrink-0 text-fg-tertiary" />
            </button>

            {isExpanded && (
              <div className={variant === 'detail' ? 'grid grid-cols-1 gap-x-4 border-t border-border-subtle px-2 py-1 md:grid-cols-2' : 'pb-1 pl-3'}>
                {item.chapters.map((chapter) => (
                  <div key={chapter.id}>
                    <ChapterButton
                      chapter={chapter}
                      onSelectChapter={onSelectChapter}
                      variant={variant}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function ChapterButton({
  chapter,
  onSelectChapter,
  variant,
}: {
  chapter: GroupableChapter;
  onSelectChapter: (chapterId: string) => void;
  variant: 'detail' | 'drawer';
}) {
  if (variant === 'drawer') {
    return (
      <button
        className={`flex w-full items-baseline gap-2 rounded-xl px-4 py-3 text-left text-sm transition-colors ${
          chapter.isActive
            ? 'bg-accent-soft font-semibold text-accent'
            : 'text-fg-secondary hover:bg-surface-muted hover:text-fg-primary'
        }`}
        onClick={() => onSelectChapter(chapter.id)}
        type="button"
      >
        <span className="min-w-0 flex-1 truncate">{chapter.title}</span>
        {chapter.pageCount !== undefined ? (
          <span className={`shrink-0 text-xs font-medium ${themeClasses.textSecondary}`}>
            {messages.book.pageCount(chapter.pageCount)}
          </span>
        ) : null}
      </button>
    );
  }

  return (
    <button
      className="group flex w-full items-baseline gap-2 rounded-lg px-4 py-1.5 text-left transition-colors hover:bg-surface-muted"
      onClick={() => onSelectChapter(chapter.id)}
      type="button"
    >
      <span className="min-w-0 flex-1 truncate font-medium leading-snug text-fg-primary transition-colors group-hover:text-accent">
        {chapter.title}
      </span>
      {chapter.pageCount !== undefined ? (
        <span className={`shrink-0 text-xs font-medium ${themeClasses.textSecondary}`}>
          {messages.book.pageCount(chapter.pageCount)}
        </span>
      ) : null}
    </button>
  );
}
