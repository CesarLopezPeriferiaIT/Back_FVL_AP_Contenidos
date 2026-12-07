import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parse } from 'yaml';

const workspaceRoot = resolve(import.meta.dirname, '../..');
const contentPath = resolve(workspaceRoot, 'aidlc-docs/construction/contracts/contenidos-v1.openapi.yaml');
const authorizationPath = resolve(workspaceRoot, 'aidlc-docs/construction/contracts/identity-authorization-v1.openapi.yaml');
const contentContract = parse(await readFile(contentPath, 'utf8'));
const authorizationContract = parse(await readFile(authorizationPath, 'utf8'));

const contentPaths = [
  '/ap/content-bundles/current',
  '/ap/content-items/{contentId}/versions/{version}',
];
if (contentContract.openapi !== '3.1.0') throw new Error('Se esperaba OpenAPI 3.1.0 para U-05.');
if (contentContract.servers?.[0]?.variables?.environment?.default !== 'dev') {
  throw new Error('El contrato candidato U-05 debe usar dev por defecto.');
}
for (const path of contentPaths) {
  if (!contentContract.paths?.[path]?.get) throw new Error(`Falta GET ${path}`);
  if (Object.keys(contentContract.paths[path]).some((method) => method !== 'get')) {
    throw new Error(`U-05 solo debe exponer GET en ${path}.`);
  }
  const responses = contentContract.paths[path].get.responses;
  for (const status of ['400', '401', '403', '404', '503']) {
    if (!responses?.[status]) throw new Error(`Falta respuesta ${status} para ${path}.`);
  }
  if (!responses?.['200']?.headers?.['X-Request-Id'] || !responses?.['200']?.headers?.['Cache-Control']) {
    throw new Error(`Faltan headers de correlación/cache seguro en ${path}.`);
  }
}
if (Object.keys(contentContract.paths ?? {}).length !== contentPaths.length) {
  throw new Error('U-05 debe conservar exactamente las dos rutas de lectura aprobadas.');
}
if (!contentContract.components?.schemas?.ContentManifest) {
  throw new Error('Falta ContentManifest en el contrato U-05.');
}
if (!contentContract.components?.schemas?.ContentManifestEnvelope) {
  throw new Error('Falta ContentManifestEnvelope en el contrato U-05.');
}
if (authorizationContract.openapi !== '3.1.0'
  || !authorizationContract.paths?.['/authorization/session-context']?.post) {
  throw new Error('Falta el contrato interno candidato de contexto de sesión D-01.');
}
const sessionOperation = authorizationContract.paths['/authorization/session-context'].post;
if (!sessionOperation.security?.some((scheme) => scheme.serviceMtls)) {
  throw new Error('La validación interna de sesión debe requerir mTLS de servicio.');
}
const sessionSchema = sessionOperation.responses?.['200']?.content?.['application/json']?.schema;
if (!['subject', 'installationId', 'activeSiteId'].every((field) => sessionSchema?.required?.includes(field))) {
  throw new Error('D-01 debe validar sesión, instalación y contexto operativo.');
}
if (sessionSchema?.properties?.permissions || sessionSchema?.properties?.capabilities) {
  throw new Error('D-01 no debe emitir grants de funcionalidades por rol o sede.');
}
console.log(`OpenAPI ${contentContract.info.version}: ${contentPaths.length} rutas U-05 y contexto candidato D-01 disponibles.`);
