/**
 * Use case that returns a published content artifact verified by digest.
 *
 * @author Jhon E. Perez Y. <jhonperez@cbit-online.com>
 * @version 1.0.0
 */
import { isDeepStrictEqual } from 'node:util';
import type { ContentItem } from '../domain/content-item.js';
import { ServiceError } from '../domain/errors.js';
import type { ContentDependencies } from './ports.js';

function findItem(items: readonly ContentItem[], contentId: string, version: string): ContentItem | undefined {
  return items.find((item) => item.contentId === contentId && item.version === version);
}

export async function getContentArtifact(
  dependencies: ContentDependencies,
  contentId: string,
  version: string,
  siteId: string,
  bearerToken: string | undefined,
  apiKey: string | undefined,
  now = Date.now(),
) {
  const identity = await dependencies.identity.authenticate(bearerToken, apiKey, siteId, contentId);
  dependencies.authorization.assertCanRead(identity, siteId, contentId);
  const publication = await dependencies.repository.findPublicationContainingArtifact(contentId, version, siteId);
  if (!publication || publication.state !== 'active' || publication.bundle.siteId !== siteId) {
    throw new ServiceError('not-found', 'El recurso no está disponible para la sede solicitada.');
  }
  if (!(Date.parse(publication.bundle.validFrom) <= now && now <= Date.parse(publication.bundle.validUntil))) {
    throw new ServiceError('expired', 'La publicación está fuera de su vigencia.');
  }
  if (dependencies.requireApprovalEvidence !== false && !publication.approvalReference?.trim()) {
    throw new ServiceError('unavailable', 'La publicación no tiene evidencia de liberación.');
  }

  const item = findItem(publication.bundle.items, contentId, version);
  if (!item) throw new ServiceError('not-found', 'El recurso no pertenece a una publicación autorizada.');
  dependencies.mediaPolicy.assertAllowed(item.mediaType);
  await dependencies.signatures.verify(publication.bundle);

  const artifact = await dependencies.artifacts.open({
    contentId: item.contentId,
    version: item.version,
    mediaType: item.mediaType,
    digest: item.digest,
  }, siteId);
  if (!artifact) throw new ServiceError('unavailable', 'El artefacto publicado no está disponible.');
  if (!isDeepStrictEqual(artifact.descriptor, {
    contentId: item.contentId,
    version: item.version,
    mediaType: item.mediaType,
    digest: item.digest,
  })) {
    artifact.body.destroy();
    throw new ServiceError('integrity-failed', 'El artefacto no coincide con la referencia publicada.');
  }
  return artifact;
}
