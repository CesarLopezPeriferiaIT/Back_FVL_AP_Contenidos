/**
 * Environment configuration and trust policy parsing for the content service.
 *
 * @author Jhon E. Perez Y. <jhonperez@cbit-online.com>
 * @version 1.0.0
 */
import { ServiceError } from '../domain/errors.js';

export interface Environment {
  nodeEnv: string;
  host: string;
  port: number;
  requestTimeoutMs: number;
  servicePrefix: string;
  authorizationFacadeUrl: string | undefined;
  authorizationFacadeTransportReady: boolean;
  allowedMediaTypes: ReadonlySet<string>;
  resourceTrustPolicy?: 'pending' | 'signed';
}

export function parseResourceTrustPolicy(value: string | undefined): 'pending' | 'signed' {
  if (value === undefined || value === '' || value === 'signed') return 'signed';
  if (value === 'pending') return 'pending';
  if (value === 'signed') return 'signed';
  throw new ServiceError('invalid', 'AP_RESOURCE_TRUST_POLICY debe ser pending o signed.');
}

function positiveInteger(value: string | undefined, fallback: number, name: string): number {
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0 || (name === 'PORT' && parsed > 65535)) {
    throw new ServiceError('invalid', `La variable ${name} debe ser un entero positivo válido.`);
  }
  return parsed;
}

function parseBoolean(value: string | undefined, fallback: boolean, name: string): boolean {
  if (value === undefined || value === '') return fallback;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new ServiceError('invalid', `La variable ${name} debe ser true o false.`);
}

function parseAuthorizationFacadeUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ServiceError('invalid', 'AUTHORIZATION_FACADE_URL debe ser una URL válida.');
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new ServiceError('invalid', 'AUTHORIZATION_FACADE_URL debe usar HTTPS y no contener credenciales, query ni fragmento.');
  }
  return url.href;
}

function parseAllowedMediaTypes(value: string | undefined): ReadonlySet<string> {
  if (!value?.trim()) return new Set();
  const types = value.split(',').map((item) => item.trim().toLowerCase()).filter(Boolean);
  const pattern = /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/;
  if (types.some((item) => !pattern.test(item))) {
    throw new ServiceError('invalid', 'CONTENT_ALLOWED_MEDIA_TYPES debe ser una lista de media types exactos.');
  }
  return new Set(types);
}

export function readEnvironment(source: NodeJS.ProcessEnv = process.env): Environment {
  const servicePrefix = source.SERVICE_PREFIX ?? '';
  if (servicePrefix !== '' && !/^\/[a-z0-9/-]*[a-z0-9-]$/.test(servicePrefix)) {
    throw new ServiceError('invalid', 'SERVICE_PREFIX debe ser vacío o una ruta absoluta sin barra final.');
  }
  const authorizationFacadeUrl = parseAuthorizationFacadeUrl(source.AUTHORIZATION_FACADE_URL);
  const authorizationFacadeTransportReady = parseBoolean(
    source.AUTHORIZATION_FACADE_TRANSPORT_READY,
    false,
    'AUTHORIZATION_FACADE_TRANSPORT_READY',
  );
  if (authorizationFacadeTransportReady && !authorizationFacadeUrl) {
    throw new ServiceError('invalid', 'AUTHORIZATION_FACADE_URL es obligatoria cuando se habilita el transporte institucional.');
  }
  return {
    nodeEnv: source.NODE_ENV ?? 'development',
    host: source.HOST ?? '0.0.0.0',
    port: positiveInteger(source.PORT, 3000, 'PORT'),
    requestTimeoutMs: positiveInteger(source.REQUEST_TIMEOUT_MS, 5000, 'REQUEST_TIMEOUT_MS'),
    servicePrefix,
    authorizationFacadeUrl,
    authorizationFacadeTransportReady,
    allowedMediaTypes: parseAllowedMediaTypes(source.CONTENT_ALLOWED_MEDIA_TYPES),
  };
}
