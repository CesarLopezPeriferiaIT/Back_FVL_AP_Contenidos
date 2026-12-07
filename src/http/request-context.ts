import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

export const requestContextMiddleware: RequestHandler = (_request, response, next) => {
  response.setHeader('X-Request-Id', randomUUID());
  response.setHeader('Cache-Control', 'no-store');
  next();
};
