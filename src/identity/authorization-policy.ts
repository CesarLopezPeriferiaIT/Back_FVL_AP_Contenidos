/**
 * Read authorization rule for content by authenticated identities.
 *
 * @author Jhon E. Perez Y. <jhonperez@cbit-online.com>
 * @version 1.0.0
 */
import { ServiceError } from '../domain/errors.js';
import type { AuthenticatedIdentity, ContentAuthorizationPolicy } from '../application/ports.js';

export class AuthenticatedContentReadPolicy implements ContentAuthorizationPolicy {
  assertCanRead(identity: AuthenticatedIdentity, siteId: string, _resourceId?: string): void {
    // siteId selects content data. It is not an authorization constraint.
    void siteId;
    if (!identity.subject || !identity.installationId) {
      throw new ServiceError('unauthorized', 'La sesión de AP no está autenticada.');
    }
  }
}
