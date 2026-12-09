import type { ContentItem, ContentDigest } from './content-item.js';

export interface DetachedSignature {
  profile: string;
  keyId: string;
  value: string;
}

export interface ContentBundle {
  schemaVersion: '1.0';
  bundleId: string;
  version: string;
  siteId: string;
  publishedAt: string;
  validFrom: string;
  validUntil: string;
  minimumAppVersion: string;
  items: readonly ContentItem[];
  digest: ContentDigest;
  signature?: DetachedSignature;
}
