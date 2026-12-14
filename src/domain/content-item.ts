/**
 * Content item and digest entities.
 *
 * @author Jhon E. Perez Y. <jhonperez@cbit-online.com>
 * @version 1.0.0
 */

export interface ContentDigest {
  algorithm: 'sha-256';
  value: string;
}

export interface ContentItem {
  contentId: string;
  version: string;
  mediaType: string;
  digest: ContentDigest;
}
