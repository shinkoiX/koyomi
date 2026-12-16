import express from 'express';
import fs from 'node:fs';
import path from 'node:path';

import {coverAssetsDirectoryPath, coverAssetsPublicPath} from './dataPaths.js';
import {requireCsrfToken} from './http/csrfMiddleware.js';
import {requireAuthSession} from './http/authMiddleware.js';
import {
  getClientAssetCacheControl,
  revalidatedClientAssetCacheControl,
} from './http/clientAssetCachePolicy.js';
import {readMediaRedirectConfig} from './http/mediaRedirect.js';
import {
  applyMediaCorsHeaders,
  authenticateMediaRedirectRequest,
  redirectMediaResourceRequest,
} from './http/mediaRedirectMiddleware.js';
import {applyAllowedOriginHeaders, requireAllowedOriginForUnsafeMethods} from './http/originPolicy.js';
import {registerAuthRoutes} from './http/routes/authRoutes.js';
import {registerBookRoutes} from './http/routes/bookRoutes.js';
import {registerHealthRoutes} from './http/routes/healthRoutes.js';
import {registerLibraryRoutes} from './http/routes/libraryRoutes.js';
import {registerMetadataRoutes} from './http/routes/metadataRoutes.js';
import {registerMobileRoutes} from './http/routes/mobileRoutes.js';
import {registerNotificationRoutes} from './http/routes/notificationRoutes.js';
import {registerPluginRoutes} from './http/routes/pluginRoutes.js';
import {registerReaderRoutes} from './http/routes/readerRoutes.js';
import {registerSettingsRoutes} from './http/routes/settingsRoutes.js';
import {startChunkedUploadCleanupScheduler} from './library/uploadChunkService.js';
import {ensureAllowedLibraryRoots} from './library/libraryPathPolicy.js';
import {logger, requestLoggingMiddleware} from './logger.js';

export function createKoyomiApp() {
  const app = express();
  const clientDistPath = path.resolve(process.cwd(), 'dist');
  const clientIndexPath = path.join(clientDistPath, 'index.html');

  ensureAllowedLibraryRoots();
  readMediaRedirectConfig();
  startChunkedUploadCleanupScheduler(logger);

  app.use('/api', requestLoggingMiddleware);
  app.use('/api', applyMediaCorsHeaders);
  app.use('/api', applyAllowedOriginHeaders);
  app.use(express.json());
  app.use('/api', requireAllowedOriginForUnsafeMethods);
  fs.mkdirSync(coverAssetsDirectoryPath, {recursive: true});

  registerAuthRoutes(app);
  registerMobileRoutes(app);
  registerHealthRoutes(app);
  app.use('/api', authenticateMediaRedirectRequest);
  app.use('/api', requireAuthSession);
  app.use('/api', requireCsrfToken);
  app.use('/api', redirectMediaResourceRequest);
  app.use(
    coverAssetsPublicPath,
    express.static(coverAssetsDirectoryPath, {
      fallthrough: false,
      immutable: true,
      index: false,
      maxAge: '1y',
    }),
  );
  registerLibraryRoutes(app);
  registerSettingsRoutes(app);
  registerReaderRoutes(app);
  registerMetadataRoutes(app);
  registerBookRoutes(app);
  registerNotificationRoutes(app);
  registerPluginRoutes(app);

  if (fs.existsSync(clientIndexPath)) {
    app.use(express.static(clientDistPath, {
      cacheControl: false,
      index: false,
      setHeaders(response, filePath) {
        response.setHeader('Cache-Control', getClientAssetCacheControl(filePath));
      },
    }));

    app.get(/^(?!\/api\/).*/, (_request, response) => {
      response.setHeader('Cache-Control', revalidatedClientAssetCacheControl);
      response.sendFile('index.html', {root: clientDistPath});
    });
  }

  return app;
}
