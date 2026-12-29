# Back_FVL_AP_Contenidos

Microservicio candidato de solo lectura para entregar el manifiesto vigente de contenidos por contexto y descargar una versión inmutable de un recurso. Pertenece a U-05 de Atención al Parto.

## Estado y límites

La distribución por volumen de solo lectura está disponible al configurar la fachada mTLS, los manifiestos y los artefactos. El almacén de confianza se requiere cuando `AP_RESOURCE_TRUST_POLICY=signed`.

Mientras FVL define el perfil, configura explícitamente `AP_RESOURCE_TRUST_POLICY=pending` en `local`, `dev`, `qas` y `prd`. Si falta la variable, U-05 conserva el modo estricto `signed`. En `pending` mantiene autenticación, autorización, sede, vigencia, tipos MIME, estructura y SHA-256, pero no requiere firmas ni referencias de aprobación. Al confirmar FVL, configura `signed` y el trust store en todos los ambientes. El E2E Docker sirve un paquete técnico sintético, que no representa aprobación clínica ni autoriza su uso asistencial.

U-05 no cambia el flujo de login ni contiene datos de pacientes. Los manifiestos y artefactos se montan desde el proceso de publicación externo; no hay endpoint público de publicación. FVL confirmó que la misma revisión oficial de contenidos se usa en local, `dev`, `qas` y `prd`; la aprobación editorial, llaves institucionales, host/gateway, certificados y publicación real siguen pendientes.

## Requisitos y ejecución local

- Node.js `>=24 <25` y npm.
- `npm ci --ignore-scripts --no-audit --no-fund`
- `npm run typecheck`
- `npm run build`
- `npm run validate:openapi`
- `npm start`

El proceso escucha por defecto en `0.0.0.0:3000`. Para desarrollo se puede copiar `.env.example` a `.env` y cargar esas variables con la herramienta local elegida; el proceso no incorpora un cargador de archivos `.env`.

## API candidata

Base: `/{SERVICE_PREFIX}/ap`. Con `SERVICE_PREFIX` vacío:

| Método | Ruta | Propósito |
| --- | --- | --- |
| `GET` | `/ap/content-bundles/current?siteId={siteId}` | Devuelve el manifiesto vigente y sus referencias inmutables. |
| `GET` | `/ap/content-items/{contentId}/versions/{version}?siteId={siteId}` | Descarga los bytes del recurso y versión referenciados por un manifiesto autorizado. |

Las peticiones protegidas requieren bearer y `X-API-Key`. El contrato de autorización D-01 es candidato; su capacidad `ap:content:read` aún no demuestra que la fachada institucional la implemente. Las respuestas incluyen `X-Request-Id` y `Cache-Control: no-store`. La descarga usa `application/octet-stream`, `Content-Disposition: attachment` y `X-Content-Type-Options: nosniff`.

`GET /healthz` reporta liveness del proceso. `GET /readyz` reporta disponibilidad de los adaptadores críticos. Liveness no implica que el servicio esté listo para tráfico funcional.

## Configuración

| Variable | Default | Uso |
| --- | --- | --- |
| `NODE_ENV` | `development` | Entorno de ejecución. |
| `HOST` | `0.0.0.0` | Interfaz de escucha del proceso. |
| `PORT` | `3000` | Puerto HTTP local. |
| `REQUEST_TIMEOUT_MS` | `5000` | Timeout del cliente candidato D-01. |
| `SERVICE_PREFIX` | vacío | Prefijo institucional previo a `/ap`. |
| `AUTHORIZATION_FACADE_URL` | vacío | URL HTTPS de la fachada, pendiente de homologación D-01. |
| `AUTHORIZATION_FACADE_TRANSPORT_READY` | `false` | Gate explícito del transporte de identidad servicio-a-servicio homologado. |
| `AP_IDENTITY_MTLS_CERT_PATH`, `AP_IDENTITY_MTLS_KEY_PATH`, `AP_IDENTITY_MTLS_CA_PATH` | vacío | Certificado de cliente, llave y CA de la fachada, como archivos montados. Alternativa para runtimes que solo entregan variables (ECS): `AP_IDENTITY_MTLS_CERT_PEM_BASE64`, `AP_IDENTITY_MTLS_KEY_PEM_BASE64` y `AP_IDENTITY_MTLS_CA_PEM_BASE64` (PEM en base64 de una línea). Por cada pieza, ruta o PEM, no ambos. |
| `CONTENT_ALLOWED_MEDIA_TYPES` | vacío | Allowlist exacta aprobada bajo D-06; vacío mantiene descarga bloqueada. |

El cliente de identidad mTLS y los adaptadores de publicación montada/firma están implementados. El gate de transporte se habilita solo con certificados y URL correctos para el ambiente; no se deben reutilizar certificados ni secretos entre ambientes. El paquete sintético local acredita el flujo técnico, no la autorización clínica/editorial.

## Imagen de contenedor

El `Dockerfile` usa etapas separadas, imagen Node 24 Alpine fijada por digest y usuario no root. El contexto excluye tests, `.env`, dependencias locales y artefactos previos. El healthcheck consulta `/healthz`; la plataforma debe usar `/readyz` para decidir si envía tráfico.

Despliegue en dev: el paquete de contenidos de la sede está versionado en `release/` (ver `release/README.md`). `buildspec.yml` (CodeBuild) construye la imagen con ese paquete en `/app/release` (solo lectura), la publica en ECR `ap-contenidos-back-dev` y genera `imagedefinitions.json` para el contenedor `contenidos` de ECS. El servicio lo usa con `CONTENT_RELEASE_PATH=/app/release/contents.json` y `CONTENT_ARTIFACT_DIR=/app/release/artifacts`.

## Flujo de ambientes

Destino previsto: construir y revisar en `dev`, promover el mismo digest a `qas` y luego a `prd`, sujeto a gates y aprobaciones institucionales. La publicación oficial conserva la misma versión, manifiesto y huellas de artefactos en todos los ambientes. Cada ambiente tiene sus propias conexiones, credenciales y certificados. No existe un ambiente técnico `pt` declarado ni se realizó despliegue institucional.

## Verificación

Las pruebas automatizadas usan fixtures no clínicos y dobles locales. Se generan durante Code Generation y se ejecutan junto con la medición de cobertura `>90 %` en la etapa Build & Test, no durante esta etapa.
