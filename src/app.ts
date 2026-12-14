/**
 * Express application for the AP content service: health checks and content routes.
 *
 * @author Jhon E. Perez Y. <jhonperez@cbit-online.com>
 * @version 1.0.0
 */
import express from 'express';
import type { Environment } from './config/environment.js';
import type { ContentDependencies } from './application/ports.js';
import { errorHandler } from './http/error-handler.js';
import { requestContextMiddleware } from './http/request-context.js';
import { createContentRouter } from './http/content.routes.js';

export function createApp(environment: Environment, dependencies: ContentDependencies) {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestContextMiddleware);
  app.get('/healthz', (_request, response) => response.status(200).json({ status: 'ok' }));
  app.get('/readyz', async (_request, response) => {
    const ready = await dependencies.isReady().catch(() => false);
    response.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'not-ready' });
  });
  app.use(`${environment.servicePrefix}/ap`, createContentRouter(dependencies));
  app.use(errorHandler);
  return app;
}
