import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Readable } from 'node:stream';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import type { Environment } from '../../src/config/environment.js';
import { ServiceError } from '../../src/domain/errors.js';
import { createUnavailableDependencies } from '../../src/infrastructure/unavailable-dependencies.js';
import { contentDependencies } from '../support/fixtures.js';

const environment: Environment = {
  nodeEnv: 'test', host: '127.0.0.1', port: 0, requestTimeoutMs: 1000,
  servicePrefix: '', authorizationFacadeUrl: undefined,
  authorizationFacadeTransportReady: false, allowedMediaTypes: new Set(['application/pdf']),
};

async function withServer(
  dependencies: ReturnType<typeof contentDependencies> | ReturnType<typeof createUnavailableDependencies>,
  action: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server: Server = createServer(createApp(environment, dependencies));
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address() as AddressInfo;
  try {
    await action(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test('liveness and readiness report the adapter state independently', async () => {
  await withServer(contentDependencies(), async (baseUrl) => {
    const live = await fetch(`${baseUrl}/healthz`);
    assert.equal(live.status, 200);
    assert.deepEqual(await live.json(), { status: 'ok' });
    assert.match(live.headers.get('x-request-id') ?? '', /^[0-9a-f-]{36}$/i);

    const ready = await fetch(`${baseUrl}/readyz`);
    assert.equal(ready.status, 200);
    assert.deepEqual(await ready.json(), { status: 'ready' });
  });
  const unavailable = createUnavailableDependencies();
  await withServer(unavailable, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/readyz`);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { status: 'not-ready' });
  });
});

test('current bundle returns the AP envelope and non-cacheable correlated response', async () => {
  await withServer(contentDependencies(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/ap/content-bundles/current?siteId=site-fixture`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.match(response.headers.get('x-request-id') ?? '', /^[0-9a-f-]{36}$/i);
    assert.deepEqual(await response.json(), {
      message: 'Catálogo de contenidos consultado.', error: false, code: 'OK',
      data: (await import('../support/fixtures.js')).contentBundle(),
    });
  });
});

test('artifact response streams exact bytes with safe download headers', async () => {
  await withServer(contentDependencies(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/ap/content-items/resource-fixture/versions/2.0.0?siteId=site-fixture`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'application/octet-stream');
    assert.equal(response.headers.get('content-disposition'), 'attachment');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.match(response.headers.get('x-request-id') ?? '', /^[0-9a-f-]{36}$/i);
    assert.equal(Buffer.from(await response.arrayBuffer()).toString('utf8'), 'non-clinical fixture bytes');
  });
});

test('invalid input and authorization failures use the AP error envelope', async () => {
  await withServer(contentDependencies(), async (baseUrl) => {
    const invalid = await fetch(`${baseUrl}/ap/content-bundles/current`);
    assert.equal(invalid.status, 400);
    assert.deepEqual(await invalid.json(), {
      message: 'El parámetro siteId es obligatorio y debe tener máximo 64 caracteres.',
      error: true, code: 'INVALID', data: null,
    });
  });

  const unauthorized = contentDependencies({
    identity: { authenticate: async () => { throw new ServiceError('unauthorized', 'Sesión inválida.'); } },
  });
  await withServer(unauthorized, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/ap/content-bundles/current?siteId=site-fixture`);
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { message: 'Sesión inválida.', error: true, code: 'UNAUTHORIZED', data: null });
  });
});

test('default dependencies fail closed for protected reads', async () => {
  await withServer(createUnavailableDependencies(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/ap/content-bundles/current?siteId=site-fixture`, {
      headers: { authorization: 'Bearer fixture-token', 'X-API-Key': 'fixture-key' },
    });
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      message: 'Servicio temporalmente no disponible.', error: true, code: 'UNAVAILABLE', data: null,
    });
  });
});

test('client disconnect destroys the in-flight artifact stream', async () => {
  let destroyCalled = false;
  let emitted = false;
  const body = new Readable({
    read() {
      if (emitted) return;
      emitted = true;
      this.push(Buffer.from('partial non-clinical fixture'));
    },
    destroy(error, callback) {
      destroyCalled = true;
      callback(error);
    },
  });
  const dependencies = contentDependencies({
    artifacts: { open: async (descriptor) => ({ descriptor, body }) },
  });
  await withServer(dependencies, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/ap/content-items/resource-fixture/versions/2.0.0?siteId=site-fixture`);
    assert.equal(response.status, 200);
    await response.body?.cancel();
    for (let attempt = 0; attempt < 20 && !destroyCalled; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    assert.equal(destroyCalled, true);
  });
});
