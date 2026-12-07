import type { ContentBundleRepository } from '../../application/ports.js';
import type { ContentPublication } from '../../domain/content-publication.js';
import { ServiceError } from '../../domain/errors.js';

export class UnavailableContentBundleRepository implements ContentBundleRepository {
  async findCurrent(_siteId: string): Promise<ContentPublication | null> {
    throw new ServiceError('unavailable', 'El repositorio institucional de contenidos no está configurado.');
  }

  async findPublicationContainingArtifact(_contentId: string, _version: string, _siteId: string): Promise<ContentPublication | null> {
    throw new ServiceError('unavailable', 'El repositorio institucional de contenidos no está configurado.');
  }
}
