/**
 * Publication state and record of a content bundle.
 *
 * @author Jhon E. Perez Y. <jhonperez@cbit-online.com>
 * @version 1.0.0
 */
import type { ContentBundle } from './content-bundle.js';

export type PublicationState = 'scheduled' | 'active' | 'expired' | 'revoked';

export interface ContentPublication {
  bundle: ContentBundle;
  state: PublicationState;
  approvalReference: string;
}
