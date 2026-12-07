import type { ContentDigest } from './content-item.js';

export interface ContentArtifactDescriptor {
  contentId: string;
  version: string;
  mediaType: string;
  digest: ContentDigest;
}
