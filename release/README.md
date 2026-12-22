# release/

Paquete de contenidos de la sede que publica este servicio. Se versiona aquí y el `Dockerfile` lo copia
en `/app/release` de la imagen (solo lectura para el usuario `node`):

```
release/
├── contents.json      # manifiesto: [{ approvalReference, bundle }]
└── artifacts/         # un archivo por elemento, nombrado con su SHA-256
```

El contenedor lo usa con:

```
CONTENT_RELEASE_PATH=/app/release/contents.json
CONTENT_ARTIFACT_DIR=/app/release/artifacts
```

Paquete actual: sede `fvl-dev`, versión `1.0.0`, 6 módulos de consulta de HU-01 a HU-05. Son referencias
técnicas de prueba, **no contenido clínico aprobado**; el contenido oficial lo publica FVL por sede (D-06).

## Reglas

- El `siteId` del manifiesto debe ser igual a `AP_IDENTITY_CONTEXT` de Login; si no, la app no carga AP.
- **Cambiar un contenido exige una versión nueva.** La app identifica cada módulo por `contentId` y versión y
  verifica su SHA-256: un archivo distinto con la misma versión se rechaza.
- Aquí nunca van secretos, llaves ni certificados (`.gitignore` los excluye).

## Actualizar el paquete

Desde la carpeta del proyecto (fuera de este repositorio):

```
node scripts/generar-contenidos-dev.mjs --sede fvl-dev --version 1.1.0
```

Reemplazar `release/contents.json` y `release/artifacts/` por los de `outputs/env-dev/contenidos-fvl-dev-v1.1.0/`
(borrar los artefactos que ya no estén en el manifiesto) y hacer commit.
