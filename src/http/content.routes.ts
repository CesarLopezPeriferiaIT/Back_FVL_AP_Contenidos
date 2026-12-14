/**
 * Routes that return the current content bundle and content artifacts.
 *
 * @author Jhon E. Perez Y. <jhonperez@cbit-online.com>
 * @version 1.0.0
 */
import { Router } from 'express';
import type { ContentDependencies } from '../application/ports.js';
import { getCurrentContentBundle } from '../application/get-current-content-bundle.js';
import { getContentArtifact } from '../application/get-content-artifact.js';
import { ServiceError } from '../domain/errors.js';
import { sendFailure } from './error-handler.js';

function readBearer(authorization: string | undefined): string | undefined {
  return authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
}

function requiredQuery(value: unknown, name: string, maxLength: number): string {
  if (typeof value !== 'string' || value.length < 1 || value.length > maxLength) {
    throw new ServiceError('invalid', `El parámetro ${name} es obligatorio y debe tener máximo ${maxLength} caracteres.`);
  }
  return value;
}

function requiredPath(value: unknown, name: string, maxLength: number): string {
  if (typeof value !== 'string' || value.length < 1 || value.length > maxLength) {
    throw new ServiceError('invalid', `El parámetro ${name} no es válido.`);
  }
  return value;
}

export function createContentRouter(dependencies: ContentDependencies): Router {
  const router = Router();

  router.get('/content-bundles/current', async (request, response) => {
    try {
      const siteId = requiredQuery(request.query.siteId, 'siteId', 64);
      const bundle = await getCurrentContentBundle(
        dependencies,
        siteId,
        readBearer(request.header('authorization')),
        request.header('X-API-Key'),
      );
      response.setHeader('Cache-Control', 'no-store');
      response.json({ message: 'Catálogo de contenidos consultado.', error: false, code: 'OK', data: bundle });
    } catch (error) {
      sendFailure(response, request, error);
    }
  });

  router.get('/content-items/:contentId/versions/:version', async (request, response) => {
    let artifactBody: import('node:stream').Readable | undefined;
    try {
      const siteId = requiredQuery(request.query.siteId, 'siteId', 64);
      const contentId = requiredPath(request.params.contentId, 'contentId', 128);
      const version = requiredPath(request.params.version, 'version', 64);
      const artifact = await getContentArtifact(
        dependencies,
        contentId,
        version,
        siteId,
        readBearer(request.header('authorization')),
        request.header('X-API-Key'),
      );
      artifactBody = artifact.body;
      response.setHeader('Cache-Control', 'no-store');
      response.setHeader('Content-Type', 'application/octet-stream');
      response.setHeader('Content-Disposition', 'attachment');
      response.setHeader('X-Content-Type-Options', 'nosniff');
      response.on('close', () => {
        if (!response.writableEnded && artifact.body.readable) artifact.body.destroy();
      });
      artifact.body.once('error', (error: Error) => {
        if (!response.headersSent) sendFailure(response, request, new ServiceError('unavailable', 'Falló la lectura del artefacto.'));
        else response.destroy(error);
      });
      artifact.body.pipe(response);
    } catch (error) {
      artifactBody?.destroy();
      sendFailure(response, request, error);
    }
  });

  return router;
}
