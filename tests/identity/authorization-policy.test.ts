import assert from 'node:assert/strict';
import test from 'node:test';
import { AuthenticatedContentReadPolicy } from '../../src/identity/authorization-policy.js';
import type { AuthenticatedIdentity } from '../../src/application/ports.js';

const policy = new AuthenticatedContentReadPolicy();
const identity: AuthenticatedIdentity = {
  subject: 'fixture-subject',
  installationId: 'fixture-installation',
  requestId: 'fixture-request',
};

test('allows an authenticated identity to use the same content functions in any site context', () => {
  assert.doesNotThrow(() => policy.assertCanRead(identity, 'site-fixture', 'resource-fixture'));
  assert.doesNotThrow(() => policy.assertCanRead(identity, 'other-site'));
  assert.throws(() => policy.assertCanRead({ ...identity, subject: '' }, 'site-fixture'), { code: 'unauthorized' });
});
