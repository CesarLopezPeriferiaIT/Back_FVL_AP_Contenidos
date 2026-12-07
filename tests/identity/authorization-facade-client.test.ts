import assert from 'node:assert/strict';
import test from 'node:test';
import { AuthorizationFacadeClient } from '../../src/identity/authorization-facade-client.js';

test('validates the same authenticated session for any content context', async () => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;
  const client = new AuthorizationFacadeClient(new URL('https://auth.example/internal/v1'), 2500, (async (input, init) => {
    requestUrl = String(input);
    requestInit = init;
    return Response.json({ subject: 'fixture-subject', installationId: 'fixture-install', activeSiteId: 'site-context' });
  }) as typeof fetch);
  const identity = await client.authenticate('fixture-bearer', 'fixture-key', 'site-fixture', 'resource-fixture');
  assert.equal(requestUrl, 'https://auth.example/internal/v1/authorization/session-context');
  assert.equal(new Headers(requestInit?.headers).get('authorization'), 'Bearer fixture-bearer');
  assert.equal(new Headers(requestInit?.headers).get('x-api-key'), 'fixture-key');
  assert.equal(requestInit?.body, undefined);
  assert.equal(identity.subject, 'fixture-subject');
  assert.equal(identity.installationId, 'fixture-install');
  assert.match(identity.requestId, /^[0-9a-f-]{36}$/);
});

test('requires both user credentials and HTTPS before calling the facade', async () => {
  const client = new AuthorizationFacadeClient(new URL('https://auth.example/internal/v1'), 100, (async () => {
    throw new Error('should not call');
  }) as typeof fetch);
  await assert.rejects(client.authenticate(undefined, 'fixture-key', 'site-fixture'), { code: 'unauthorized' });
  assert.throws(() => new AuthorizationFacadeClient(new URL('http://auth.example/internal/v1'), 100), { code: 'unavailable' });
});

test('maps auth, network and malformed facade responses without exposing payloads', async () => {
  for (const [status, code] of [[401, 'unauthorized'], [403, 'forbidden'], [503, 'unavailable']] as const) {
    const client = new AuthorizationFacadeClient(new URL('https://auth.example/'), 100, (async () => new Response(null, { status })) as typeof fetch);
    await assert.rejects(client.authenticate('bearer', 'key', 'site-fixture'), { code });
  }
  const network = new AuthorizationFacadeClient(new URL('https://auth.example/'), 100, (async () => { throw new Error('network'); }) as typeof fetch);
  await assert.rejects(network.authenticate('bearer', 'key', 'site-fixture'), { code: 'unavailable' });
  const malformed = new AuthorizationFacadeClient(new URL('https://auth.example/'), 100, (async () => Response.json({ subject: 'u' })) as typeof fetch);
  await assert.rejects(malformed.authenticate('bearer', 'key', 'site-fixture'), { code: 'unavailable' });
});
