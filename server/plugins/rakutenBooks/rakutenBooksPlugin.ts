import {preserveFileMetadataFields} from '../../metadata/metadataRecords.js';
import type {KoyomiPlugin} from '../pluginContracts.js';
import {
  getRakutenBooksConfigStatus,
  parseRakutenBooksConfigInput,
  rakutenBooksPluginId,
  updateRakutenBooksConfig,
} from './rakutenBooksConfigRepository.js';
import {
  scrapeRakutenBooksMetadata,
  searchRakutenBooksCandidates,
} from './rakutenBooksMetadataSource.js';

export {rakutenBooksPluginId} from './rakutenBooksConfigRepository.js';

export const rakutenBooksPlugin: KoyomiPlugin = {
  builtIn: false,
  capabilities: ['configuration', 'metadata-scrape', 'metadata-candidates'],
  category: 'metadata',
  config: {
    descriptor: {
      fields: [
        {id: 'applicationId', inputType: 'password', label: 'Application ID'},
        {id: 'accessKey', inputType: 'password', label: 'Access key'},
      ],
      title: 'Rakuten Books',
    },
    getStatus: getRakutenBooksConfigStatus,
    parseInput: parseRakutenBooksConfigInput,
    update: updateRakutenBooksConfig,
  },
  description: 'Searches Rakuten Books and applies matched book metadata.',
  id: rakutenBooksPluginId,
  locked: false,
  metadataSource: {
    id: rakutenBooksPluginId,
    name: 'Rakuten Books',
    prepareCandidateMetadata: ({candidate, previousMetadata}) => {
      return preserveFileMetadataFields(candidate.metadata, previousMetadata);
    },
    scrape: (input) => {
      if (input.shelf.bookType !== 'NovelPublished') {
        return Promise.resolve(null);
      }

      return scrapeRakutenBooksMetadata({
        currentMetadata: input.previousMetadata,
        fallbackTitle: input.fallbackTitle,
      });
    },
    searchCandidates: (input) => {
      if (input.shelf.bookType !== 'NovelPublished') {
        return Promise.resolve([]);
      }

      return searchRakutenBooksCandidates({
        author: input.author,
        currentMetadata: input.previousMetadata,
        fallbackTitle: input.fallbackTitle,
        isbn: input.isbn,
        title: input.title,
      });
    },
  },
  name: 'Rakuten Books',
};
