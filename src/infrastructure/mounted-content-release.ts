/**
 * Content publication read from mounted files and verified by digest and signature.
 *
 * @author Jhon E. Perez Y. <jhonperez@cbit-online.com>
 * @version 1.0.0
 */
import { open } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Readable } from 'node:stream';
import type { ContentDependencies } from '../application/ports.js';
import type { ContentBundle } from '../domain/content-bundle.js';
import { ServiceError } from '../domain/errors.js';
import { validateContentManifest } from '../validation/content-manifest-validator.js';
import { canonicalJson, loadTrust, sha256 } from './signed-release.js';

const maxArtifactBytes = 16 * 1024 * 1024;

export function mountedContentRelease(
  path: string,
  trustPath: string | undefined,
  directory: string,
  trustPolicy: 'pending' | 'signed' = 'signed',
) {
  if (trustPolicy === 'signed' && !trustPath) {
    throw new Error('Falta AP_RESOURCE_TRUST_PATH para publicar con firma.');
  }
  const trusted = trustPath ? loadTrust(trustPath) : undefined;
  const verifyManifest = (bundle: ContentBundle) => {
    const { signature, ...manifest } = bundle;
    if (bundle.digest.value.toLowerCase() !== sha256(canonicalJson(bundle.items))) {
      throw new ServiceError('integrity-failed', 'La huella del manifiesto no coincide.');
    }
    if (trustPolicy === 'pending') return;
    if (!trusted || !signature || signature.profile !== 'jcs-ed25519' ||
        !trusted(signature.keyId, canonicalJson(manifest), Buffer.from(signature.value, 'base64'))) {
      throw new ServiceError('integrity-failed', 'La firma o la huella del manifiesto no coincide.');
    }
  };
  const records: unknown = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(records) || !records.length) throw new Error('Falta la publicación de contenidos AP.');
  const releases = new Map<string, { bundle: ContentBundle; approvalReference: string; state: 'active' }>();
  for (const record of records) {
    if (!record || (trustPolicy === 'signed' &&
        (typeof record.approvalReference !== 'string' || !record.approvalReference.trim()))) {
      throw new Error('Cada manifiesto requiere referencia de aprobación en modo firmado.');
    }
    const bundle = validateContentManifest(record.bundle);
    verifyManifest(bundle);
    const itemKeys = new Set(bundle.items.map(({ contentId, version }) => JSON.stringify([contentId, version])));
    if (releases.has(bundle.siteId) || itemKeys.size !== bundle.items.length ||
        Date.parse(bundle.validFrom) >= Date.parse(bundle.validUntil)) {
      throw new Error('La publicación de contenidos contiene IDs duplicados o una vigencia inválida.');
    }
    releases.set(bundle.siteId, {
      bundle,
      approvalReference: typeof record.approvalReference === 'string' ? record.approvalReference : '',
      state: 'active',
    });
  }
  return {
    repository: {
      async findCurrent(site) { return releases.get(site) ?? null; },
      async findPublicationContainingArtifact(id, version, site) {
        const release = releases.get(site);
        return release?.bundle.items.some((item) => item.contentId === id && item.version === version)
          ? release : null;
      },
    },
    artifacts: {
      async open(descriptor) {
        const digest = descriptor.digest.value.toLowerCase();
        if (!/^[a-f0-9]{64}$/.test(digest)) return null;
        const file = await open(resolve(directory, digest), 'r').catch(() => null);
        if (!file) return null;
        try {
          const stat = await file.stat();
          if (!stat.isFile() || stat.size > maxArtifactBytes) throw new ServiceError('integrity-failed', 'Tamaño de artefacto inválido.');
          const buffer = Buffer.alloc(stat.size + 1);
          let offset = 0;
          while (offset < buffer.length) {
            const { bytesRead } = await file.read(buffer, offset, buffer.length - offset, offset);
            if (!bytesRead) break;
            offset += bytesRead;
          }
          const body = buffer.subarray(0, offset);
          if (offset !== stat.size || sha256(body) !== digest) {
            throw new ServiceError('integrity-failed', 'La huella del artefacto no coincide.');
          }
          return { descriptor, body: Readable.from([body]) };
        } finally {
          await file.close();
        }
      },
    },
    signatures: { async verify(bundle) { verifyManifest(bundle); } },
    requireApprovalEvidence: trustPolicy === 'signed',
  } satisfies Pick<ContentDependencies, 'repository' | 'artifacts' | 'signatures' | 'requireApprovalEvidence'>;
}
