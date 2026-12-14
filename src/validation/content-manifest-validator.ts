/**
 * JSON schema validation of content manifests.
 *
 * @author Jhon E. Perez Y. <jhonperez@cbit-online.com>
 * @version 1.0.0
 */
import { Ajv2020 } from 'ajv/dist/2020.js';
import manifestSchema from './content-manifest.schema.json' with { type: 'json' };
import { ServiceError } from '../domain/errors.js';
import type { ContentBundle } from '../domain/content-bundle.js';

export interface ContentManifestEnvelope {
  message: string;
  error: false;
  code: 'OK';
  data: ContentBundle;
}

const ajv = new Ajv2020({ allErrors: true, strict: true });
ajv.addFormat('date-time', (value: string) => {
  const isoDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
  return isoDateTime.test(value) && Number.isFinite(Date.parse(value));
});

const validateManifest = ajv.compile<ContentBundle>(manifestSchema);
const validateEnvelope = ajv.compile<ContentManifestEnvelope>({
  type: 'object',
  additionalProperties: false,
  required: ['message', 'error', 'code', 'data'],
  properties: {
    message: { type: 'string' },
    error: { const: false },
    code: { const: 'OK' },
    data: { $ref: 'https://fvl.invalid/schemas/ap-content-manifest-1.0.json' },
  },
});

export function validateContentManifest(value: unknown): ContentBundle {
  if (!validateManifest(value)) {
    throw new ServiceError('invalid', 'El manifiesto de contenido no cumple el esquema candidato.');
  }
  return value;
}

export function validateContentManifestEnvelope(value: unknown): ContentManifestEnvelope {
  if (!validateEnvelope(value)) {
    throw new ServiceError('invalid', 'La respuesta del manifiesto no cumple el envelope AP.');
  }
  return value;
}
