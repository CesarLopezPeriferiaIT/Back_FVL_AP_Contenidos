/**
 * Fail-closed dependencies for environments without institutional providers.
 *
 * @author Jhon E. Perez Y. <jhonperez@cbit-online.com>
 * @version 1.0.0
 */
import type {
  ContentAuthorizationPolicy,
  ContentDependencies,
  ContentMediaPolicy,
  IdentityPort,
} from '../application/ports.js';
import { ServiceError } from '../domain/errors.js';
import { AuthenticatedContentReadPolicy } from '../identity/authorization-policy.js';
import { UnavailableContentArtifactStore } from './artifacts/unavailable-content-artifact-store.js';
import { UnavailableContentBundleRepository } from './repositories/unavailable-content-bundle-repository.js';
import { UnavailableContentSignatureVerifier } from './signatures/unavailable-content-signature-verifier.js';

class UnavailableIdentity implements IdentityPort {
  async authenticate(bearerToken: string | undefined, apiKey: string | undefined): Promise<never> {
    if (!bearerToken || !apiKey) throw new ServiceError('unauthorized', 'Se requieren bearer y X-API-Key.');
    throw new ServiceError('unavailable', 'La validación de sesión institucional no está configurada.');
  }
}

class ConfiguredContentMediaPolicy implements ContentMediaPolicy {
  constructor(private readonly allowedMediaTypes: ReadonlySet<string>) {}

  assertAllowed(mediaType: string): void {
    if (this.allowedMediaTypes.size === 0) {
      throw new ServiceError('unavailable', 'El allowlist institucional de formatos no está configurado.');
    }
    if (!this.allowedMediaTypes.has(mediaType.toLowerCase())) {
      throw new ServiceError('incompatible', 'El formato no está habilitado para distribución.');
    }
  }
}

export function createUnavailableDependencies(
  allowedMediaTypes: ReadonlySet<string> = new Set(),
): ContentDependencies {
  const authorization: ContentAuthorizationPolicy = new AuthenticatedContentReadPolicy();
  return {
    isReady: async () => false,
    repository: new UnavailableContentBundleRepository(),
    artifacts: new UnavailableContentArtifactStore(),
    identity: new UnavailableIdentity(),
    authorization,
    signatures: new UnavailableContentSignatureVerifier(),
    mediaPolicy: new ConfiguredContentMediaPolicy(allowedMediaTypes),
  };
}
