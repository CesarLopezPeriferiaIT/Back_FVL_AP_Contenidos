import type { Environment } from '../config/environment.js';
import { AuthorizationFacadeClient } from '../identity/authorization-facade-client.js';
import { AuthenticatedContentReadPolicy } from '../identity/authorization-policy.js';
import { createUnavailableDependencies } from './unavailable-dependencies.js';
import { runtimeMtlsFetch, probeIdentity } from '../identity/mtls-fetch.js';
import { mountedContentRelease } from './mounted-content-release.js';

export function createDependencies(environment: Environment) {
  const dependencies = createUnavailableDependencies(environment.allowedMediaTypes);
  const release = process.env.CONTENT_RELEASE_PATH;
  const trust = process.env.AP_RESOURCE_TRUST_PATH;
  if (environment.authorizationFacadeUrl && environment.authorizationFacadeTransportReady) {
    const endpoint = new URL(environment.authorizationFacadeUrl);
    const fetcher = runtimeMtlsFetch(Boolean(release));
    dependencies.identity = new AuthorizationFacadeClient(
      endpoint,
      environment.requestTimeoutMs,
      fetcher,
    );
    dependencies.authorization = new AuthenticatedContentReadPolicy();
    if (!release) return dependencies;
    if (!trust) throw new Error('Falta AP_RESOURCE_TRUST_PATH.');
    const directory = process.env.CONTENT_ARTIFACT_DIR;
    if (!directory || !environment.allowedMediaTypes.size) {
      throw new Error('Los contenidos publicados requieren un directorio de artefactos y tipos MIME permitidos.');
    }
    return {
      ...dependencies, ...mountedContentRelease(release, trust, directory),
      isReady: () => probeIdentity(endpoint, fetcher, environment.requestTimeoutMs),
    };
  }
  if (release) throw new Error('La publicación AP requiere la fachada de identidad.');
  return dependencies;
}
