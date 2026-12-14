/**
 * Middleware that sets the request identifier and context.
 *
 * @author Jhon E. Perez Y. <jhonperez@cbit-online.com>
 * @version 1.0.0
 */
import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

export const requestContextMiddleware: RequestHandler = (_request, response, next) => {
  response.setHeader('X-Request-Id', randomUUID());
  response.setHeader('Cache-Control', 'no-store');
  next();
};
