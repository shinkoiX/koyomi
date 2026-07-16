import type {Express} from 'express';

import {registerBookCatalogRoutes} from './bookCatalogRoutes.js';
import {registerBookProgressRoutes} from './bookProgressRoutes.js';
import {registerBookReaderRoutes} from './bookReaderRoutes.js';
import {registerBookStateRoutes} from './bookStateRoutes.js';

export function registerBookRoutes(app: Express) {
  registerBookCatalogRoutes(app);
  registerBookStateRoutes(app);
  registerBookProgressRoutes(app);
  registerBookReaderRoutes(app);
}
