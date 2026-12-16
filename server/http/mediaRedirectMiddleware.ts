import type {NextFunction, Request, Response} from 'express';

import {AuthSecretNotConfiguredError} from '../auth/authSecrets.js';
import {getRequestLogger} from '../logger.js';
import {
  createSignedMediaRedirectUrl,
  isAllowlistedMediaCorsRequest,
  isAllowlistedMediaReadRequest,
  isMediaRedirectRequestLoop,
  readMediaRedirectConfig,
  verifySignedMediaRequest,
} from './mediaRedirect.js';
import {appendVaryOrigin, isAllowedRequestOrigin} from './originPolicy.js';

const verifiedMediaResponses = new WeakSet<Response>();
const exposedMediaCorsHeaders = 'Content-Disposition, Content-Length';

export function isMediaRedirectVerified(response: Response) {
  return verifiedMediaResponses.has(response);
}

export function applyMediaCorsHeaders(request: Request, response: Response, next: NextFunction) {
  const config = readMediaRedirectConfig();

  if (!config || !isAllowlistedMediaCorsRequest(request.method, request.originalUrl)) {
    next();
    return;
  }

  response.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  appendVaryOrigin(response);

  if (isAllowedRequestOrigin(request)) {
    response.setHeader('Access-Control-Expose-Headers', exposedMediaCorsHeaders);
  }

  next();
}

export function authenticateMediaRedirectRequest(request: Request, response: Response, next: NextFunction) {
  const verification = verifySignedMediaRequest({
    method: request.method,
    originalUrl: request.originalUrl,
  });

  if (verification.status === 'valid') {
    verifiedMediaResponses.add(response);
    next();
    return;
  }

  if (verification.status === 'invalid') {
    getRequestLogger(response).warn(
      {reason: verification.reason},
      'Rejected invalid media redirect signature',
    );
    response.status(401).json({error: 'Media signature is invalid or expired.'});
    return;
  }

  next();
}

export function redirectMediaResourceRequest(request: Request, response: Response, next: NextFunction) {
  const config = readMediaRedirectConfig();

  if (!config || !isAllowlistedMediaReadRequest(request.method, request.originalUrl)) {
    next();
    return;
  }

  if (isMediaRedirectVerified(response) || isMediaRedirectRequestLoop(request, config)) {
    next();
    return;
  }

  try {
    const redirectUrl = createSignedMediaRedirectUrl({
      config,
      originalUrl: request.originalUrl,
    });

    if (!redirectUrl) {
      next();
      return;
    }

    response.setHeader('Cache-Control', 'private, no-store');
    response.redirect(302, redirectUrl);
  } catch (error) {
    if (error instanceof AuthSecretNotConfiguredError) {
      getRequestLogger(response).error('Media redirect secret is not configured');
      response.status(500).json({error: 'Media redirect secret is not configured.'});
      return;
    }

    throw error;
  }
}
