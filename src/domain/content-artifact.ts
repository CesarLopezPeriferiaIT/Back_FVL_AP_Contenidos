/**
 * Content artifact descriptor entity.
 *
 * @author Jhon E. Perez Y. <jhonperez@cbit-online.com>
 * @version 1.0.0
 */
import type { ContentDigest } from './content-item.js';

export interface ContentArtifactDescriptor {
  contentId: string;
  version: string;
  mediaType: string;
  digest: ContentDigest;
}
