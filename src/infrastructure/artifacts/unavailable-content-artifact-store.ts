import type { ContentArtifactDescriptor } from '../../domain/content-artifact.js';
import type { ContentArtifactStore, StoredContentArtifact } from '../../application/ports.js';
import { ServiceError } from '../../domain/errors.js';

export class UnavailableContentArtifactStore implements ContentArtifactStore {
  async open(_descriptor: ContentArtifactDescriptor, _siteId: string): Promise<StoredContentArtifact | null> {
    throw new ServiceError('unavailable', 'El almacén institucional de contenidos no está configurado.');
  }
}
