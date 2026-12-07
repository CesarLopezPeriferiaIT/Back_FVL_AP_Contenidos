import type { ContentSignatureVerifier } from '../../application/ports.js';
import type { ContentBundle } from '../../domain/content-bundle.js';
import { ServiceError } from '../../domain/errors.js';

export class UnavailableContentSignatureVerifier implements ContentSignatureVerifier {
  async verify(_bundle: ContentBundle): Promise<void> {
    throw new ServiceError('unavailable', 'El perfil y la confianza de firma institucional no están configurados.');
  }
}
