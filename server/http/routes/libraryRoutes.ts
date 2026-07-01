import type {Express} from 'express';

import {registerCatalogRoutes} from './catalogRoutes.js';
import {registerShelfRoutes} from './shelfRoutes.js';
import {registerShelfUploadRoutes} from './shelfUploadRoutes.js';

export function registerLibraryRoutes(app: Express) {
  registerCatalogRoutes(app);
  registerShelfRoutes(app);
  registerShelfUploadRoutes(app);
}
