/**
 * Composition of the content service dependencies for the configured environment.
 *
 * @author Jhon E. Perez Y. <jhonperez@cbit-online.com>
 * @version 1.0.0
 */
import { parseResourceTrustPolicy, type Environment } from '../config/environment.js';
import { AuthorizationFacadeClient } from '../identity/authorization-facade-client.js';
import { AuthenticatedContentReadPolicy } from '../identity/authorization-policy.js';
import { createUnavailableDependencies } from './unavailable-dependencies.js';
import { runtimeMtlsFetch, probeIdentity } from '../identity/mtls-fetch.js';
import { mountedContentRelease } from './mounted-content-release.js';

export function createDependencies(environment: Environment) {
  const dependencies = createUnavailableDependencies(environment.allowedMediaTypes);
  const release = process.env.CONTENT_RELEASE_PATH;
  const trust = process.env.AP_RESOURCE_TRUST_PATH;
  const trustPolicy = environment.resourceTrustPolicy ?? parseResourceTrustPolicy(process.env.AP_RESOURCE_TRUST_POLICY);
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
    if (trustPolicy === 'signed' && !trust) {
      throw new Error('Falta AP_RESOURCE_TRUST_PATH para AP_RESOURCE_TRUST_POLICY=signed.');
    }
    const directory = process.env.CONTENT_ARTIFACT_DIR;
    if (!directory || !environment.allowedMediaTypes.size) {
      throw new Error('Los contenidos publicados requieren un directorio de artefactos y tipos MIME permitidos.');
    }
    return {
      ...dependencies, ...mountedContentRelease(
        release,
        trustPolicy === 'signed' ? trust : undefined,
        directory,
        trustPolicy,
      ),
      isReady: () => probeIdentity(endpoint, fetcher, environment.requestTimeoutMs),
    };
  }
  if (release) throw new Error('La publicación AP requiere la fachada de identidad.');
  return dependencies;
}
