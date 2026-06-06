import type {KoyomiPlugin} from '../pluginContracts.js';
import {
  aiIsbnPluginId,
  getAiIsbnConfigStatus,
  parseAiIsbnConfigInput,
  updateAiIsbnConfig,
} from './aiIsbnConfigRepository.js';
import {
  scrapeAiIsbnMetadata,
  searchAiIsbnCandidates,
} from './aiIsbnMetadataSource.js';

export {aiIsbnPluginId} from './aiIsbnConfigRepository.js';

export const aiIsbnPlugin: KoyomiPlugin = {
  builtIn: false,
  capabilities: ['configuration', 'metadata-scrape', 'metadata-candidates'],
  category: 'metadata',
  config: {
    descriptor: {
      fields: [
        {id: 'baseUrl', inputType: 'text', label: 'Base URL'},
        {id: 'model', inputType: 'text', label: 'Model'},
        {id: 'timeoutMinutes', inputType: 'text', label: 'Timeout minutes'},
        {id: 'concurrency', inputType: 'text', label: 'Concurrency'},
        {id: 'apiKey', inputType: 'password', label: 'API key'},
      ],
      title: 'AI ISBN',
    },
    getStatus: getAiIsbnConfigStatus,
    parseInput: parseAiIsbnConfigInput,
    update: updateAiIsbnConfig,
  },
  description: 'Uses an OpenAI-compatible model to infer and apply missing ISBN metadata.',
  id: aiIsbnPluginId,
  locked: false,
  metadataSource: {
    getScrapeConcurrency: () => getAiIsbnConfigStatus().concurrency,
    id: aiIsbnPluginId,
    name: 'AI ISBN',
    scrape: scrapeAiIsbnMetadata,
    searchCandidates: searchAiIsbnCandidates,
  },
  name: 'AI ISBN',
};
