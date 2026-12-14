/**
 * Use case that returns the current content bundle for a site.
 *
 * @author Jhon E. Perez Y. <jhonperez@cbit-online.com>
 * @version 1.0.0
 */
import { ServiceError } from '../domain/errors.js';
import type { ContentDependencies } from './ports.js';

export async function getCurrentContentBundle(
  dependencies: ContentDependencies,
  siteId: string,
  bearerToken: string | undefined,
  apiKey: string | undefined,
  now = Date.now(),
) {
  const identity = await dependencies.identity.authenticate(bearerToken, apiKey, siteId);
  dependencies.authorization.assertCanRead(identity, siteId);
  const publication = await dependencies.repository.findCurrent(siteId);
  if (!publication || publication.state !== 'active' || publication.bundle.siteId !== siteId) {
    throw new ServiceError('not-found', 'No hay un catálogo vigente disponible para la sede.');
  }

  const validFrom = Date.parse(publication.bundle.validFrom);
  const validUntil = Date.parse(publication.bundle.validUntil);
  if (!(validFrom <= now && now <= validUntil)) {
    throw new ServiceError('expired', 'El catálogo está fuera de su vigencia.');
  }
  if (dependencies.requireApprovalEvidence !== false && !publication.approvalReference?.trim()) {
    throw new ServiceError('unavailable', 'La publicación no tiene evidencia de liberación.');
  }
  for (const item of publication.bundle.items) dependencies.mediaPolicy.assertAllowed(item.mediaType);
  await dependencies.signatures.verify(publication.bundle);
  return publication.bundle;
}
