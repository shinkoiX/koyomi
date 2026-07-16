import {resumeMetadataScrapeJobs} from './metadata/metadataJobService.js';

export {MetadataBookNotFoundError} from './metadata/metadataBookContext.js';
export {
  applyMetadataScrapeCandidate,
  listMetadataBooks,
  searchMetadataScrapeCandidates,
  updateMetadataBook,
} from './metadata/metadataBookService.js';
export {
  createMetadataScrapeJob,
  getMetadataJob,
  listMetadataJobs,
  resumeMetadataScrapeJobs,
} from './metadata/metadataJobService.js';
export {
  listMetadataScrapeSources,
  UnsupportedMetadataScrapeSourceError,
} from './metadata/metadataSourceService.js';

resumeMetadataScrapeJobs();
