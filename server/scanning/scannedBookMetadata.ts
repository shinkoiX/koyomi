export interface ScannedBookMetadata {
  embedded?: import('../metadata/companionTypes.js').EmbeddedNavigation;
  author: string;
  cover: string;
  coverThumbnail: string;
  description: string;
  publisher: string;
  language: string;
  publishedAt: string;
  isbn: string;
  serialStartedAt: string;
  serialUpdatedAt: string;
  serialUrl: string;
  subjects: string[];
  title: string;
}
