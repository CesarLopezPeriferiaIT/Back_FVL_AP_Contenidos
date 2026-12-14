/**
 * Ports between the content use cases and their repository, artifact and identity adapters.
 *
 * @author Jhon E. Perez Y. <jhonperez@cbit-online.com>
 * @version 1.0.0
 */
import type { Readable } from 'node:stream';
import type { ContentBundle } from '../domain/content-bundle.js';
import type { ContentArtifactDescriptor } from '../domain/content-artifact.js';
import type { ContentPublication } from '../domain/content-publication.js';

export interface AuthenticatedIdentity {
  subject: string;
  installationId: string;
  requestId: string;
}

export interface ContentBundleRepository {
  findCurrent(siteId: string): Promise<ContentPublication | null>;
  findPublicationContainingArtifact(
    contentId: string,
    version: string,
    siteId: string,
  ): Promise<ContentPublication | null>;
}

export interface StoredContentArtifact {
  descriptor: ContentArtifactDescriptor;
  body: Readable;
}

export interface ContentArtifactStore {
  open(descriptor: ContentArtifactDescriptor, siteId: string): Promise<StoredContentArtifact | null>;
}

export interface IdentityPort {
  authenticate(
    bearerToken: string | undefined,
    apiKey: string | undefined,
    siteId: string,
    resourceId?: string,
  ): Promise<AuthenticatedIdentity>;
}

export interface ContentAuthorizationPolicy {
  assertCanRead(identity: AuthenticatedIdentity, siteId: string, resourceId?: string): void;
}

export interface ContentSignatureVerifier {
  verify(bundle: ContentBundle): Promise<void>;
}

export interface ContentMediaPolicy {
  assertAllowed(mediaType: string): void;
}

export interface ContentDependencies {
  isReady(): Promise<boolean>;
  repository: ContentBundleRepository;
  artifacts: ContentArtifactStore;
  identity: IdentityPort;
  authorization: ContentAuthorizationPolicy;
  signatures: ContentSignatureVerifier;
  mediaPolicy: ContentMediaPolicy;
  /** Defaults to true in tests and unconfigured providers. */
  requireApprovalEvidence?: boolean;
}
