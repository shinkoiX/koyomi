import type {NavigationEntry, SeriesMembership} from '../../shared/library/bookNavigation.js';
import type {BookRecord} from '../types.js';

export type CompanionFields = Partial<Pick<BookRecord,
  'title' | 'author' | 'description' | 'language' | 'publisher' | 'publishedAt' | 'isbn' | 'subjects'>>;

export type ChapterStart =
  | {page: number; side?: 'left' | 'right'}
  | {href: string}
  | {line: number}
  | {spine: number; paragraph: number};

export interface CompanionChapter {
  title: string;
  start: ChapterStart;
}

export interface CompanionVolume {
  position?: number;
  title?: string;
  chapters?: CompanionChapter[];
}

export interface BookCompanion extends CompanionVolume {
  metadata?: CompanionFields;
  series?: SeriesMembership;
  volumes?: Array<CompanionVolume & {file: string}>;
}

export interface FileNavigation {
  position?: number;
  metadata?: CompanionFields;
  title?: string;
  navigation?: NavigationEntry[];
}

export interface EmbeddedNavigation {
  series?: SeriesMembership;
  entries?: Array<Pick<NavigationEntry, 'title' | 'index'>>;
  targets?: Record<string, number>;
}

export interface IndexedNavigation {
  native: EmbeddedNavigation;
  file: FileNavigation;
  input?: CompanionChapter[];
}
