import type {MetadataScrapeJobItem, MetadataScrapeResult} from '@/features/library/models/types';

export function areSetsEqual<TValue>(left: Set<TValue>, right: Set<TValue>) {
  if (left.size !== right.size) {
    return false;
  }

  for (const value of left) {
    if (!right.has(value)) {
      return false;
    }
  }

  return true;
}

export function stripFileExtension(fileName: string) {
  return fileName.replace(/\.[^.]+$/, '');
}

export function toMetadataScrapeResult(item: MetadataScrapeJobItem): MetadataScrapeResult | null {
  if (item.status === 'pending' || item.status === 'running') {
    return null;
  }

  return {
    bookFileId: item.bookFileId,
    bookId: item.bookId,
    error: item.error || undefined,
    previousMetadata: item.previousMetadata,
    scrapedMetadata: item.scrapedMetadata ?? undefined,
    status: item.status,
  };
}
