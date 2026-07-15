export interface GroupableChapter {
  id: string;
  isActive?: boolean;
  isCompleted?: boolean;
  majorTitle?: string;
  order?: number;
  pageCount?: number;
  title: string;
}

export type ChapterDirectoryItem =
  | {
    chapter: GroupableChapter;
    type: 'chapter';
  }
  | {
    chapters: GroupableChapter[];
    id: string;
    title: string;
    type: 'group';
  };

export function groupChaptersByMajorTitle(chapters: GroupableChapter[]): ChapterDirectoryItem[] {
  const items: ChapterDirectoryItem[] = [];

  for (const chapter of chapters) {
    if (!chapter.majorTitle) {
      items.push({chapter, type: 'chapter'});
      continue;
    }

    const previousItem = items.at(-1);

    if (previousItem?.type === 'group' && previousItem.title === chapter.majorTitle) {
      previousItem.chapters.push(chapter);
      continue;
    }

    items.push({
      chapters: [chapter],
      id: `${chapter.majorTitle}:${chapter.id}`,
      title: chapter.majorTitle,
      type: 'group',
    });
  }

  return items;
}

export function getActiveChapterGroupIds(items: ChapterDirectoryItem[]) {
  const groupIds: string[] = [];

  for (const item of items) {
    if (item.type === 'group' && item.chapters.some((chapter) => chapter.isActive)) {
      groupIds.push(item.id);
    }
  }

  return groupIds;
}

export function getChapterGroupIds(items: ChapterDirectoryItem[]) {
  const groupIds: string[] = [];

  for (const item of items) {
    if (item.type === 'group') {
      groupIds.push(item.id);
    }
  }

  return groupIds;
}
