import path from 'node:path';

import {dataDirectoryPath} from './dataPaths.js';
import {initializeDatabase} from './database/initializeDatabase.js';

export {initializeDatabase} from './database/initializeDatabase.js';

export const database = initializeDatabase(path.join(dataDirectoryPath, 'koyomi.sqlite'));
