import type {Express} from 'express';

import {registerShelfChunkedUploadRoutes} from './shelfChunkedUploadRoutes.js';
import {registerShelfDirectUploadRoutes} from './shelfDirectUploadRoutes.js';
import {registerShelfUploadPreviewRoutes} from './shelfUploadPreviewRoutes.js';

export function registerShelfUploadRoutes(app: Express) {
  registerShelfUploadPreviewRoutes(app);
  registerShelfDirectUploadRoutes(app);
  registerShelfChunkedUploadRoutes(app);
}
