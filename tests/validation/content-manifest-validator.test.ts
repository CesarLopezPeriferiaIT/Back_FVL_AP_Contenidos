import assert from 'node:assert/strict';
import test from 'node:test';
import { validateContentManifest, validateContentManifestEnvelope } from '../../src/validation/content-manifest-validator.js';
import { contentBundle } from '../support/fixtures.js';

test('accepts a structurally valid content manifest and AP envelope', () => {
  const bundle = contentBundle();
  assert.deepEqual(validateContentManifest(bundle), bundle);
  assert.deepEqual(validateContentManifestEnvelope({ message: 'ok', error: false, code: 'OK', data: bundle }).data, bundle);
});

test('rejects extra fields, unsupported schema version, malformed digest and invalid dates', () => {
  assert.throws(() => validateContentManifest({ ...contentBundle(), patient: 'must-not-appear' }), { code: 'invalid' });
  assert.throws(() => validateContentManifest({ ...contentBundle(), schemaVersion: '2.0' }), { code: 'invalid' });
  const badDigest = contentBundle({ digest: { algorithm: 'sha-256', value: 'abc' } });
  assert.throws(() => validateContentManifest(badDigest), { code: 'invalid' });
  assert.throws(() => validateContentManifest(contentBundle({ validUntil: 'not-a-date' })), { code: 'invalid' });
});

test('rejects malformed resource media types and detached signatures', () => {
  const badMedia = contentBundle({ items: [{ ...contentBundle().items[0]!, mediaType: 'application/pdf\r\nX-Evil: y' }] });
  assert.throws(() => validateContentManifest(badMedia), { code: 'invalid' });
  const badSignature = contentBundle({ signature: { profile: 'x', keyId: 'k', value: 'not base64!' } });
  assert.throws(() => validateContentManifest(badSignature), { code: 'invalid' });
});

test('rejects malformed AP envelopes', () => {
  const bundle = contentBundle();
  assert.throws(() => validateContentManifestEnvelope({ message: 'ok', error: true, code: 'OK', data: bundle }), { code: 'invalid' });
  assert.throws(() => validateContentManifestEnvelope({ message: 'ok', error: false, code: 'OK', data: bundle, extra: true }), { code: 'invalid' });
});
