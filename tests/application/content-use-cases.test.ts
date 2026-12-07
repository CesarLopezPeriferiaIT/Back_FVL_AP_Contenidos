import assert from 'node:assert/strict';
import test from 'node:test';
import { getCurrentContentBundle } from '../../src/application/get-current-content-bundle.js';
import { getContentArtifact } from '../../src/application/get-content-artifact.js';
import { ServiceError } from '../../src/domain/errors.js';
import { artifactDescriptor, contentBundle, contentDependencies, publication } from '../support/fixtures.js';

const now = Date.parse('2026-12-03T12:00:00Z');

test('current lookup authorizes site, verifies release and returns the active bundle', async () => {
  let verified = false;
  const base = contentDependencies();
  const bundle = await getCurrentContentBundle({ ...base, signatures: { verify: async () => { verified = true; } } }, 'site-fixture', 'token', 'key', now);
  assert.equal(bundle.bundleId, 'bundle-fixture');
  assert.equal(verified, true);
});

test('current lookup fails closed for missing, wrong-site, inactive, expired or unapproved bundles', async () => {
  const base = contentDependencies();
  await assert.rejects(getCurrentContentBundle({ ...base, repository: { ...base.repository, findCurrent: async () => null } }, 'site-fixture', 'token', 'key', now), { code: 'not-found' });
  await assert.rejects(getCurrentContentBundle({ ...base, repository: { ...base.repository, findCurrent: async () => publication(contentBundle({ siteId: 'other-site' })) } }, 'site-fixture', 'token', 'key', now), { code: 'not-found' });
  await assert.rejects(getCurrentContentBundle({ ...base, repository: { ...base.repository, findCurrent: async () => publication(contentBundle(), 'revoked') } }, 'site-fixture', 'token', 'key', now), { code: 'not-found' });
  await assert.rejects(getCurrentContentBundle({ ...base, repository: { ...base.repository, findCurrent: async () => publication(contentBundle({ validUntil: '2026-01-02T00:00:00Z' })) } }, 'site-fixture', 'token', 'key', now), { code: 'expired' });
  await assert.rejects(getCurrentContentBundle({ ...base, repository: { ...base.repository, findCurrent: async () => publication(contentBundle(), 'active', '') } }, 'site-fixture', 'token', 'key', now), { code: 'unavailable' });
});

test('current lookup enforces media allowlist and signature trust', async () => {
  const base = contentDependencies();
  await assert.rejects(getCurrentContentBundle({ ...base, mediaPolicy: { assertAllowed: () => { throw new ServiceError('incompatible', 'blocked'); } } }, 'site-fixture', 'token', 'key', now), { code: 'incompatible' });
  await assert.rejects(getCurrentContentBundle({ ...base, signatures: { verify: async () => { throw new ServiceError('unavailable', 'trust missing'); } } }, 'site-fixture', 'token', 'key', now), { code: 'unavailable' });
});

test('artifact lookup returns only a referenced exact version after authorization and verification', async () => {
  const base = contentDependencies();
  const artifact = await getContentArtifact(base, 'resource-fixture', '2.0.0', 'site-fixture', 'token', 'key', now);
  assert.deepEqual(artifact.descriptor, artifactDescriptor());
  assert.equal(artifact.body.readable, true);
});

test('artifact lookup hides missing, unreferenced, revoked, wrong-site and expired publications', async () => {
  const base = contentDependencies();
  await assert.rejects(getContentArtifact({ ...base, repository: { ...base.repository, findPublicationContainingArtifact: async () => null } }, 'missing', '1', 'site-fixture', 't', 'k', now), { code: 'not-found' });
  const noItems = contentBundle({ items: [] });
  await assert.rejects(getContentArtifact({ ...base, repository: { ...base.repository, findPublicationContainingArtifact: async () => publication(noItems) } }, 'resource-fixture', '2.0.0', 'site-fixture', 't', 'k', now), { code: 'not-found' });
  await assert.rejects(getContentArtifact({ ...base, repository: { ...base.repository, findPublicationContainingArtifact: async () => publication(contentBundle(), 'revoked') } }, 'resource-fixture', '2.0.0', 'site-fixture', 't', 'k', now), { code: 'not-found' });
  await assert.rejects(getContentArtifact({ ...base, repository: { ...base.repository, findPublicationContainingArtifact: async () => publication(contentBundle({ siteId: 'other' })) } }, 'resource-fixture', '2.0.0', 'site-fixture', 't', 'k', now), { code: 'not-found' });
  await assert.rejects(getContentArtifact({ ...base, repository: { ...base.repository, findPublicationContainingArtifact: async () => publication(contentBundle({ validUntil: '2026-01-02T00:00:00Z' })) } }, 'resource-fixture', '2.0.0', 'site-fixture', 't', 'k', now), { code: 'expired' });
});

test('artifact lookup rejects untrusted signatures, disallowed media and store failures', async () => {
  const base = contentDependencies();
  await assert.rejects(getContentArtifact({ ...base, signatures: { verify: async () => { throw new ServiceError('unavailable', 'no trust'); } } }, 'resource-fixture', '2.0.0', 'site-fixture', 't', 'k', now), { code: 'unavailable' });
  await assert.rejects(getContentArtifact({ ...base, mediaPolicy: { assertAllowed: () => { throw new ServiceError('incompatible', 'blocked'); } } }, 'resource-fixture', '2.0.0', 'site-fixture', 't', 'k', now), { code: 'incompatible' });
  await assert.rejects(getContentArtifact({ ...base, artifacts: { open: async () => null } }, 'resource-fixture', '2.0.0', 'site-fixture', 't', 'k', now), { code: 'unavailable' });
});

test('artifact lookup destroys a stream whose metadata does not match the manifest digest', async () => {
  const base = contentDependencies();
  let destroyed = false;
  const body = new (await import('node:stream')).Readable({ read() { /* empty fixture stream */ }, destroy(error, callback) { destroyed = true; callback(error); } });
  await assert.rejects(getContentArtifact({ ...base, artifacts: { open: async (descriptor) => ({ descriptor: { ...descriptor, digest: { algorithm: 'sha-256', value: 'c'.repeat(64) } }, body }) } }, 'resource-fixture', '2.0.0', 'site-fixture', 't', 'k', now), { code: 'integrity-failed' });
  assert.equal(destroyed, true);
});
