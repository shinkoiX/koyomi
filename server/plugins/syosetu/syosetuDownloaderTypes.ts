export interface SyosetuBookMeta {
  author: string;
  description: string;
  language: string;
  ncode: string;
  serialURL: string;
  startedAt: string;
  title: string;
  updatedAt: string;
}

export interface SyosetuChapterRef {
  id: string;
  index: number;
  publishedAt: string;
  sectionChapterIndex: number;
  sectionIndex: number;
  sectionTitle: string;
  title: string;
  url: string;
}

export interface SyosetuSection {
  chapters: SyosetuChapterRef[];
  hasParentChapter?: boolean;
  id: string;
  title: string;
}

export interface SyosetuBookData {
  meta: SyosetuBookMeta;
  sections: SyosetuSection[];
}

export interface SyosetuDownloadedChapter extends SyosetuChapterRef {
  bodyXhtml: string;
}

export interface SyosetuDownloadedBook extends SyosetuBookData {
  chapters: SyosetuDownloadedChapter[];
}

export interface SyosetuEpubManifestChapter {
  href: string;
  id: string;
  index: number;
  publishedAt: string;
  sectionChapterIndex: number;
  sectionIndex: number;
  sectionTitle: string;
  title: string;
  url: string;
}

export interface SyosetuEpubManifest {
  chapters: SyosetuEpubManifestChapter[];
  meta: SyosetuBookMeta;
  sections: SyosetuSection[];
  version: 1;
}
