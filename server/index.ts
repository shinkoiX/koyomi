import express from 'express';
import fs from 'node:fs';
import path from 'node:path';

import {coverAssetsDirectoryPath, coverAssetsPublicPath} from './dataPaths.js';
import {loadDotEnvFile} from './env.js';
import {requireAuthSession} from './http/authMiddleware.js';
import {registerAuthRoutes} from './http/routes/authRoutes.js';
import {registerBookRoutes} from './http/routes/bookRoutes.js';
import {registerLibraryRoutes} from './http/routes/libraryRoutes.js';
import {registerMetadataRoutes} from './http/routes/metadataRoutes.js';
import {registerNotificationRoutes} from './http/routes/notificationRoutes.js';
import {registerPluginRoutes} from './http/routes/pluginRoutes.js';
import {registerReaderRoutes} from './http/routes/readerRoutes.js';
import {registerSettingsRoutes} from './http/routes/settingsRoutes.js';
import {logger, requestLoggingMiddleware} from './logger.js';
import {startTrackingUpdateScheduler} from './tracking/trackingService.js';

loadDotEnvFile();

const serverPort = Number(process.env.PORT ?? process.env.SERVER_PORT ?? 4000);
const serverHost = process.env.HOST ?? process.env.SERVER_HOST ?? '127.0.0.1';
const app = express();
const clientDistPath = path.resolve(process.cwd(), 'dist');
const clientIndexPath = path.join(clientDistPath, 'index.html');

app.use('/api', requestLoggingMiddleware);
app.use(express.json());
fs.mkdirSync(coverAssetsDirectoryPath, {recursive: true});
app.use(
  coverAssetsPublicPath,
  express.static(coverAssetsDirectoryPath, {
    fallthrough: false,
    immutable: true,
    index: false,
    maxAge: '1y',
  }),
);

registerAuthRoutes(app);
app.use('/api', requireAuthSession);
registerLibraryRoutes(app);
registerSettingsRoutes(app);
registerReaderRoutes(app);
registerMetadataRoutes(app);
registerBookRoutes(app);
registerNotificationRoutes(app);
registerPluginRoutes(app);

if (fs.existsSync(clientIndexPath)) {
  app.use(express.static(clientDistPath, {index: false}));

  app.get(/^(?!\/api\/).*/, (_request, response) => {
    response.sendFile(clientIndexPath);
  });
}

app.listen(serverPort, serverHost, () => {
  startTrackingUpdateScheduler();
  logger.info(
    {
      serverHost,
      serverPort,
    },
    'Shelf API listening',
  );
});
