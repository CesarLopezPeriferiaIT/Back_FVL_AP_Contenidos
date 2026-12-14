/**
 * Content signature verifier that fails closed when not configured.
 *
 * @author Jhon E. Perez Y. <jhonperez@cbit-online.com>
 * @version 1.0.0
 */
import type { ContentSignatureVerifier } from '../../application/ports.js';
import type { ContentBundle } from '../../domain/content-bundle.js';
import { ServiceError } from '../../domain/errors.js';

export class UnavailableContentSignatureVerifier implements ContentSignatureVerifier {
  async verify(_bundle: ContentBundle): Promise<void> {
    throw new ServiceError('unavailable', 'El perfil y la confianza de firma institucional no están configurados.');
  }
}
