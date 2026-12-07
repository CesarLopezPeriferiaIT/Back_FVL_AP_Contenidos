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
