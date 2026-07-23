import type {Express} from 'express';

import {
  getShelfCoverCollageFileName,
  isShelfCoverCollageVariant,
  shelfCoverCollageSourceCount,
} from '../../catalog/shelfCoverCollageAssets.js';
import {
  InvalidShelfCoverCollageAssetError,
  loadShelfCoverCollageAsset,
} from '../../catalog/shelfCoverCollageRenderer.js';
import {shelfCoverCollageAssetsPublicPath} from '../../dataPaths.js';
import {getRequestLogger} from '../../logger.js';

export function registerShelfCoverCollageRoutes(app: Express) {
  app.get(`${shelfCoverCollageAssetsPublicPath}/:fileName`, async (request, response) => {
    const parsedRequest = parseShelfCoverCollageAssetRequest(
      request.params.fileName,
      request.query.source,
      request.query.variant,
    );

    if (!parsedRequest) {
      response.status(400).json({error: 'Invalid shelf cover collage asset request.'});
      return;
    }

    try {
      const asset = await loadShelfCoverCollageAsset(parsedRequest);
      response.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
      response.type('image/webp');
      response.send(asset);
    } catch (error) {
      if (error instanceof InvalidShelfCoverCollageAssetError) {
        response.status(400).json({error: error.message});
        return;
      }

      getRequestLogger(response).error(
        {err: error, fileName: parsedRequest.fileName},
        'Failed to render shelf cover collage',
      );
      response.status(500).json({error: 'Failed to render shelf cover collage.'});
    }
  });
}

function parseShelfCoverCollageAssetRequest(
  fileName: string,
  sourceValue: unknown,
  variantValue: unknown,
) {
  if (
    typeof variantValue !== 'string'
    || !isShelfCoverCollageVariant(variantValue)
    || !Array.isArray(sourceValue)
    || sourceValue.length !== shelfCoverCollageSourceCount
    || !sourceValue.every((source) => typeof source === 'string')
  ) {
    return null;
  }

  const sources = sourceValue as string[];

  if (getShelfCoverCollageFileName(sources, variantValue) !== fileName) {
    return null;
  }

  return {fileName, sources, variant: variantValue};
}
