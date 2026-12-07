import { Readable } from 'node:stream';
import type { ContentDependencies, ContentBundleRepository, ContentArtifactStore } from '../../src/application/ports.js';
import type { ContentBundle } from '../../src/domain/content-bundle.js';
import type { ContentArtifactDescriptor } from '../../src/domain/content-artifact.js';
import type { ContentPublication } from '../../src/domain/content-publication.js';

export function contentBundle(overrides: Partial<ContentBundle> = {}): ContentBundle {
  return {
    schemaVersion: '1.0',
    bundleId: 'bundle-fixture',
    version: '1.0.0',
    siteId: 'site-fixture',
    publishedAt: '2026-01-01T00:00:00Z',
    validFrom: '2026-01-01T00:00:00Z',
    validUntil: '2099-01-01T00:00:00Z',
    minimumAppVersion: '1.0.0',
    items: [{
      contentId: 'resource-fixture',
      version: '2.0.0',
      mediaType: 'application/pdf',
      digest: { algorithm: 'sha-256', value: 'a'.repeat(64) },
    }],
    digest: { algorithm: 'sha-256', value: 'b'.repeat(64) },
    signature: { profile: 'fixture-profile', keyId: 'fixture-key', value: 'Zml4dHVyZS1zaWduYXR1cmU=' },
    ...overrides,
  };
}

export function publication(
  bundle = contentBundle(),
  state: ContentPublication['state'] = 'active',
  approvalReference = 'release-fixture',
): ContentPublication {
  return { bundle, state, approvalReference };
}

export function artifactDescriptor(bundle = contentBundle()): ContentArtifactDescriptor {
  const item = bundle.items[0];
  if (!item) throw new Error('Fixture requires one non-clinical resource item.');
  return { contentId: item.contentId, version: item.version, mediaType: item.mediaType, digest: item.digest };
}

export function contentDependencies(overrides: Partial<ContentDependencies> = {}): ContentDependencies {
  const bundle = contentBundle();
  const published = publication(bundle);
  const repository: ContentBundleRepository = {
    findCurrent: async () => published,
    findPublicationContainingArtifact: async () => published,
  };
  const artifacts: ContentArtifactStore = {
    open: async (descriptor) => ({
      descriptor,
      body: Readable.from([Buffer.from('non-clinical fixture bytes')]),
    }),
  };
  return {
    isReady: async () => true,
    repository,
    artifacts,
    identity: {
      authenticate: async () => ({
        subject: 'test-subject',
        installationId: 'test-installation',
        requestId: 'test-request',
      }),
    },
    authorization: { assertCanRead: () => undefined },
    signatures: { verify: async () => undefined },
    mediaPolicy: { assertAllowed: () => undefined },
    ...overrides,
  };
}
