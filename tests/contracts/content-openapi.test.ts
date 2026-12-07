import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parse } from 'yaml';

interface ApiResponse {
  headers?: Record<string, { schema?: { const?: string } }>;
}

interface ContentPath {
  get: { responses: Record<string, ApiResponse> };
  post?: unknown;
  put?: unknown;
}

interface ContentOpenApi {
  openapi: string;
  servers: Array<{ variables: { environment: { default: string } } }>;
  paths: Record<string, ContentPath>;
}

interface AuthorizationOpenApi {
  paths: Record<string, { post: {
    responses: Record<string, {
      content?: Record<string, { schema: { required?: string[]; properties?: Record<string, unknown> } }>;
    }>;
    security: Array<Record<string, unknown>>;
  } }>;
}

const root = resolve(import.meta.dirname, '../../../..');
const contentContract = parse(await readFile(resolve(root, 'aidlc-docs/construction/contracts/contenidos-v1.openapi.yaml'), 'utf8')) as unknown as ContentOpenApi;
const authorizationContract = parse(await readFile(resolve(root, 'aidlc-docs/construction/contracts/identity-authorization-v1.openapi.yaml'), 'utf8')) as unknown as AuthorizationOpenApi;

test('content API keeps only the two approved GETs and dev as default', () => {
  assert.equal(contentContract.openapi, '3.1.0');
  assert.equal(contentContract.servers[0]!.variables.environment.default, 'dev');
  assert.ok(contentContract.paths['/ap/content-bundles/current']!.get);
  assert.ok(contentContract.paths['/ap/content-items/{contentId}/versions/{version}']!.get);
  assert.equal(contentContract.paths['/ap/content-bundles/current']!.post, undefined);
  assert.equal(contentContract.paths['/ap/content-items/{contentId}/versions/{version}']!.put, undefined);
  assert.deepEqual(Object.keys(contentContract.paths).sort(), [
    '/ap/content-bundles/current',
    '/ap/content-items/{contentId}/versions/{version}',
  ].sort());
});

test('U-05 documents validation errors and safe response headers', () => {
  for (const path of Object.values(contentContract.paths)) {
    const responses = path.get.responses;
    for (const status of ['400', '401', '403', '404', '503']) assert.ok(responses[status]);
    assert.ok(responses['200']?.headers?.['X-Request-Id']);
    assert.ok(responses['200']?.headers?.['Cache-Control']);
  }
  const artifactHeaders = contentContract.paths['/ap/content-items/{contentId}/versions/{version}']!.get.responses['200']?.headers;
  assert.equal(artifactHeaders?.['Content-Disposition']?.schema?.const, 'attachment');
  assert.equal(artifactHeaders?.['X-Content-Type-Options']?.schema?.const, 'nosniff');
});

test('shared D-01 candidate validates session without role/site feature grants', () => {
  const operation = authorizationContract.paths['/authorization/session-context']!.post;
  const responseSchema = operation.responses['200']!.content!['application/json']!.schema;
  assert.deepEqual(responseSchema.required?.sort(), ['activeSiteId', 'installationId', 'subject']);
  assert.ok(responseSchema.properties);
  assert.equal(responseSchema.properties['permissions'], undefined);
  assert.equal(responseSchema.properties['capabilities'], undefined);
  assert.ok(operation.security.some((scheme) => 'serviceMtls' in scheme));
});
