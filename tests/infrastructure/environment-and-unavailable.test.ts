import assert from 'node:assert/strict';
import test from 'node:test';
import { readEnvironment } from '../../src/config/environment.js';
import { ServiceError } from '../../src/domain/errors.js';
import { createUnavailableDependencies } from '../../src/infrastructure/unavailable-dependencies.js';
import { contentBundle } from '../support/fixtures.js';

test('defaults to closed configuration and parses approved exact media types', () => {
  const environment = readEnvironment({});
  assert.equal(environment.authorizationFacadeTransportReady, false);
  assert.equal(environment.authorizationFacadeUrl, undefined);
  assert.equal(environment.allowedMediaTypes.size, 0);
  const configured = readEnvironment({
    AUTHORIZATION_FACADE_URL: 'https://auth.example/internal/v1',
    AUTHORIZATION_FACADE_TRANSPORT_READY: 'true',
    CONTENT_ALLOWED_MEDIA_TYPES: 'application/pdf, application/json',
  });
  assert.equal(configured.authorizationFacadeTransportReady, true);
  assert.deepEqual([...configured.allowedMediaTypes], ['application/pdf', 'application/json']);
});

test('rejects invalid environment values and incomplete transport configuration', () => {
  assert.throws(() => readEnvironment({ AUTHORIZATION_FACADE_TRANSPORT_READY: 'true' }), ServiceError);
  assert.throws(() => readEnvironment({ AUTHORIZATION_FACADE_URL: 'http://auth.example/' }), ServiceError);
  assert.throws(() => readEnvironment({ AUTHORIZATION_FACADE_URL: 'https://user:secret@auth.example/' }), ServiceError);
  assert.throws(() => readEnvironment({ AUTHORIZATION_FACADE_TRANSPORT_READY: 'yes' }), ServiceError);
  assert.throws(() => readEnvironment({ CONTENT_ALLOWED_MEDIA_TYPES: 'application/*' }), ServiceError);
  assert.throws(() => readEnvironment({ SERVICE_PREFIX: '/invalid/' }), ServiceError);
  assert.throws(() => readEnvironment({ PORT: '70000' }), ServiceError);
});

test('unavailable dependencies never claim readiness or provide content', async () => {
  const dependencies = createUnavailableDependencies();
  assert.equal(await dependencies.isReady(), false);
  await assert.rejects(dependencies.identity.authenticate(undefined, undefined, 'site-fixture'), { code: 'unauthorized' });
  await assert.rejects(dependencies.identity.authenticate('bearer', 'key', 'site-fixture'), { code: 'unavailable' });
  await assert.rejects(dependencies.repository.findCurrent('site-fixture'), { code: 'unavailable' });
  await assert.rejects(dependencies.repository.findPublicationContainingArtifact('resource-fixture', '1', 'site-fixture'), { code: 'unavailable' });
  await assert.rejects(dependencies.artifacts.open({ contentId: 'resource-fixture', version: '1', mediaType: 'application/pdf', digest: contentBundle().digest }, 'site-fixture'), { code: 'unavailable' });
  await assert.rejects(dependencies.signatures.verify(contentBundle()), { code: 'unavailable' });
  assert.throws(() => dependencies.mediaPolicy.assertAllowed('application/pdf'), { code: 'unavailable' });
});

test('configured media policy allows only exact entries', () => {
  const dependencies = createUnavailableDependencies(new Set(['application/pdf']));
  assert.doesNotThrow(() => dependencies.mediaPolicy.assertAllowed('application/pdf'));
  assert.throws(() => dependencies.mediaPolicy.assertAllowed('application/json'), { code: 'incompatible' });
});
