import type {XmlRecord} from './epubReaderTypes.js';
import {asArray, getRecord, readElementText} from './epubXmlUtils.js';
import type {SeriesMembership} from '../../shared/library/bookNavigation.js';

export function readEpubSeries(metadata: XmlRecord): SeriesMembership | undefined {
  const tags = asArray(metadata.meta).map(getRecord).filter((tag) => tag !== null);
  const collection = tags.find((tag) => tag.property === 'belongs-to-collection' &&
    !tags.some((meta) => meta.property === 'collection-type' && meta.refines === '#' + tag.id &&
      readElementText(meta) !== 'series'));
  const name = readElementText(collection) || readElementText(tags.find((tag) => tag.name === 'calibre:series')?.content);
  if (!name) return;
  const order = collection
    ? readElementText(tags.find((tag) => tag.property === 'group-position' && tag.refines === '#' + collection.id))
    : readElementText(tags.find((tag) => tag.name === 'calibre:series_index')?.content);
  return {key: name.normalize('NFKC').toLowerCase(), name, position: order && Number.isFinite(+order) ? +order : undefined};
}
