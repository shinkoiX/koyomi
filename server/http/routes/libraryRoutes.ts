import type {Express} from 'express';

import {registerCatalogRoutes} from './catalogRoutes.js';
import {registerShelfRoutes} from './shelfRoutes.js';

export function registerLibraryRoutes(app: Express) {
  registerCatalogRoutes(app);
  registerShelfRoutes(app);
}
