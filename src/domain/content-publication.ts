import type { ContentBundle } from './content-bundle.js';

export type PublicationState = 'scheduled' | 'active' | 'expired' | 'revoked';

export interface ContentPublication {
  bundle: ContentBundle;
  state: PublicationState;
  approvalReference: string;
}
