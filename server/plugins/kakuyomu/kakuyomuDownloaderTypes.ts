export interface KakuyomuBookMeta {
  author: string;
  description: string;
  language: string;
  serialURL: string;
  startedAt: string;
  title: string;
  updatedAt: string;
  workId: string;
}

export interface KakuyomuChapterRef {
  id: string;
  index: number;
  publishedAt: string;
  sectionChapterIndex: number;
  sectionIndex: number;
  sectionTitle: string;
  title: string;
  url: string;
}

export interface KakuyomuSection {
  chapters: KakuyomuChapterRef[];
  hasParentChapter?: boolean;
  id: string;
  title: string;
}

export interface KakuyomuBookData {
  meta: KakuyomuBookMeta;
  sections: KakuyomuSection[];
}

export interface KakuyomuDownloadedChapter extends KakuyomuChapterRef {
  bodyXhtml: string;
}

export interface KakuyomuDownloadedBook extends KakuyomuBookData {
  chapters: KakuyomuDownloadedChapter[];
}

export interface KakuyomuEpubManifestChapter {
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

export interface KakuyomuEpubManifest {
  chapters: KakuyomuEpubManifestChapter[];
  meta: KakuyomuBookMeta;
  sections: KakuyomuSection[];
  version: 1;
}
