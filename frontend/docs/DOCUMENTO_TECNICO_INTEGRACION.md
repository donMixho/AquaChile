# Documento Técnico de Integración - AquaChile

**Versión:** 1.0 · 2026-12-03
**Alcance:** arquitectura final del MVP (portal público, gestión interna, IA) y contratos de integración.
**Documentos relacionados:** [openapi.yaml](openapi.yaml) (contrato de la API, visible en `/api-docs`) ·
[MANUAL_USUARIO.md](MANUAL_USUARIO.md) · [DOCUMENTO_COBERTURA_TESTING.md](DOCUMENTO_COBERTURA_TESTING.md) ·
[HOJA_DE_RUTA_Y_ESPECIFICACIONES_TECNICAS.md](HOJA_DE_RUTA_Y_ESPECIFICACIONES_TECNICAS.md) (evolución futura).

---

## 1. Vista general

```
                        Navegador (React 19 + Vite 8 + Tailwind 4)
        ┌──────────────────────────────┬──────────────────────────────────────┐
        │ Público (sin login)          │ Interno (JWT de Supabase Auth)       │
        │ /ofertas  /ofertas/:id/...   │ Admin · Reclutador · Operaciones     │
        │ /api-docs                    │ + Asistente IA                       │
        └──────────────┬───────────────┴────────────────┬─────────────────────┘
                       │ apikey (anon)                  │ apikey + Authorization: Bearer <JWT>
                       ▼                                ▼
   ┌──────────────────────────────────── Supabase ──────────────────────────────────┐
   │ Auth (/auth/v1)   PostgREST (/rest/v1) + RLS   Storage (/storage/v1)            │
   │                   RPC SECURITY DEFINER          · cvs (privado)                 │
   │                   Triggers de auditoría         · curriculums (público)         │
   │ Edge Functions (Deno, /functions/v1): asistente-candidatos · admin-usuarios     │
   └────────────────────────────┬───────────────────────────────┬───────────────────┘
                                │ LLM_API_KEY (secreto)         │
                                ▼                               ▼
                    Proveedor LLM compatible con OpenAI    Google Apps Script (webhook)
                    (por defecto gpt-4o-mini)              carpetas Drive, informes PDF, correo
```

No hay backend propio: Supabase cumple ese rol. La lógica sensible vive en la base (RLS, funciones SQL, triggers) y en
dos Edge Functions que guardan los secretos fuera del navegador. El diseño con Spring Boot descrito en la hoja de ruta
queda como evolución posible, no como estado actual.

| Capa | Tecnología | Ubicación |
|---|---|---|
| Frontend | React 19, react-router-dom 7, Tailwind 4, jsPDF | `frontend/src` |
| Datos y API | Supabase Postgres + PostgREST | `frontend/docs/*.sql` |
| Funciones de servidor | Supabase Edge Functions (Deno/TypeScript) | `frontend/supabase/functions` |
| Integración documental | Google Apps Script | `frontend/docs/apps_script_informes.gs` |
| Contrato de API | OpenAPI 3.0.3 | `frontend/docs/openapi.yaml` → `/api-docs` |

## 2. Autenticación y autorización

- **Supabase Auth** (correo y contraseña) emite un **JWT** de corta duración y un *refresh token*. El cliente
  `@supabase/supabase-js` lo renueva y lo envía como `Authorization: Bearer <JWT>` junto con la cabecera `apikey`.
- El **rol** viaja en `app_metadata.rol` del JWT (`admin`, `reclutador`, `operaciones`). Solo el servidor puede
  escribir `app_metadata`, por lo que el usuario no puede cambiar su rol desde el navegador.
- En el frontend, `src/context/permisos.js` es la fuente única de la matriz rol → permiso. `ProtectedRoute` bloquea
  rutas y los menús se arman según el rol. Esto es experiencia de usuario; **la barrera real es RLS**.
- La función SQL `usuario_activo()` exige que el perfil esté *Activo*: un usuario revocado deja de leer y escribir
  aunque su JWT siga vigente.
- Invitaciones, revocación y cambio de rol pasan por la Edge Function **`admin-usuarios`**, que verifica que quien
  llama sea admin activo y usa la `service_role` solo en el servidor.

## 3. Seguridad de datos: Row Level Security

| Tabla / objeto | `anon` (portal) | Usuario activo | Restricciones adicionales |
|---|---|---|---|
| `solicitudes` | Lee solo `publicada = true` y `estado <> 'Cerrada'` | Lee todas | Crear/editar: admin o reclutador activos. Sin DELETE |
| `candidatos` | Sin acceso directo | Lee todos | Crear/editar: admin o reclutador; eliminar: admin; la decisión de Operaciones tiene su propia migración. Alta pública solo vía RPC `postular_a_oferta` |
| `evaluaciones` | Sin acceso | Admin y reclutador | Operaciones solo ve evaluaciones de candidatos *Apto* |
| `perfiles` | Sin acceso | Lee su propio perfil; el admin activo lee todos | Altas y cambios vía `admin-usuarios` |
| `log_auditoria` | Sin acceso | Solo admin activo, lectura | Lo escriben triggers; nadie lo edita desde la API |
| Bucket `cvs` | INSERT con ruta `postulaciones/<32 hex>.(pdf\|doc\|docx)` | Lectura con URL firmada (1 h) | Privado, 5 MB, PDF/DOC/DOCX |
| Bucket `curriculums` | — | Subida desde *Nuevo candidato* | **Público** (ver sección 9) |

## 4. Portal público de ofertas y postulación

Migración: [migracion_portal_ofertas.sql](migracion_portal_ofertas.sql) (se ejecuta después de las migraciones
listadas en el README).

1. **Publicación.** El reclutador o admin crea o edita una solicitud con los campos del portal (ubicación,
   modalidad, funciones, requisitos, beneficios, rango de sueldo) y marca *Publicar*. El trigger `fechar_publicacion`
   registra `publicada_en`.
2. **Listado público** (`/ofertas`): `GET /rest/v1/solicitudes?publicada=eq.true&estado=neq.Cerrada` con la clave
   `anon`. RLS impide ver ofertas no publicadas aunque se omita el filtro.
3. **Postulación** (`/ofertas/:id/postular`), en este orden:
   1. Validación en el navegador: nombre, RUT (módulo 11), correo, teléfono y CV ≤ 5 MB en PDF/DOC/DOCX.
   2. Subida del CV a `cvs/postulaciones/<uuid sin guiones>.<ext>` (nombre aleatorio: no expone datos personales).
   3. `POST /rest/v1/rpc/postular_a_oferta` (SECURITY DEFINER): vuelve a validar los datos, verifica que la oferta
      siga publicada, rechaza un RUT que ya postuló (error `P0001` con mensaje legible), inserta el candidato en
      estado *Pendiente* y devuelve `{ id, token }`.
   4. Sin bloquear al postulante, se pide al webhook de Apps Script la carpeta Drive y se guarda con
      `vincular_carpeta_postulacion(id, token, url)`; el token de un solo uso impide que otro la modifique.
   5. Si la subida del CV falla, no se registra al postulante.
4. **Revisión interna.** El postulante aparece en *Candidatos → Todos* sin responsable. Su CV se abre con
   `POST /storage/v1/object/sign/cvs/...` (URL firmada válida por una hora), nunca con una URL pública.

## 5. Edge Functions

| Función | Uso | Seguridad | Códigos |
|---|---|---|---|
| `asistente-candidatos` | Responde consultas en lenguaje natural sobre candidatos y solicitudes | JWT obligatorio; usuario activo; Operaciones solo recibe datos de candidatos *Apto* | 200, 400, 401, 403, 500, 502, 503 (falta `LLM_API_KEY`), 504 |
| `admin-usuarios` | Invitar, cambiar estado y cambiar rol de integrantes | JWT de admin activo; `service_role` solo en el servidor | 200, 400, 401, 403, 404, 500 |

Secretos (`supabase secrets set`): `LLM_API_KEY` (obligatorio para la IA), `LLM_API_URL` y `LLM_MODEL` (opcionales;
por defecto `gpt-4o-mini`). Despliegue: `supabase functions deploy asistente-candidatos` y `... admin-usuarios`.

## 6. Guardrails éticos del asistente de IA

| Riesgo | Medida implementada |
|---|---|
| Decisiones automáticas | El *prompt* de sistema prohíbe recomendar contratar o descartar; solo resume y compara datos. Las decisiones quedan en la entrevista (reclutador) y en la pantalla de Aptos (Operaciones) |
| Falta de transparencia | Cada respuesta debe indicar los criterios usados y sus limitaciones, y cerrar recordando la revisión humana |
| Sesgo y datos sensibles | La función no envía RUT, teléfono ni correo al modelo, y el *prompt* prohíbe usar o inferir edad, sexo, nacionalidad, salud, religión o afiliación como criterio |
| Exceso de datos | Máximo 150 candidatos por consulta y 1500 caracteres del CV por candidato |
| Acceso indebido | El contexto se arma en el servidor según el rol; Operaciones solo ve Aptos |
| Confianza excesiva | Aviso permanente en el chat: *"Apoyo orientativo de IA: No toma decisiones automáticas de contratación o descarte. Requiere revisión humana obligatoria."* y panel *Criterios y limitaciones* |
| Trazabilidad | Cada respuesta enlaza la ficha del candidato citado (`[CANDIDATO:id]` → *Ver ficha*) para verificar la fuente |

Limitación: el texto del CV (`cv_texto`) se envía resumido y puede contener datos personales escritos por el propio
postulante; el modelo tiene la instrucción de ignorarlos, pero no hay un filtro automático previo.

## 7. Integración con Google Drive y correo

`VITE_GOOGLE_DRIVE_WEBHOOK_URL` apunta a un Web App de Apps Script ([apps_script_informes.gs](apps_script_informes.gs)).
Crea la carpeta del candidato, guarda los informes PDF (`VITE_DRIVE_SUBIR_INFORMES=true`) y, tras la decisión de
Operaciones, envía al candidato la versión de su informe sin observaciones internas
(`VITE_ENVIAR_INFORME_CORREO=true`). Si el webhook falla, el flujo principal continúa y se informa en pantalla.

Informe PDF dual (`src/utils/informePdf.js`): versión **interna** (incluye observaciones y conclusiones del
entrevistador) y versión **candidato** (sin ellas); ambas con un máximo de dos hojas.

## 8. Contrato de API (OpenAPI)

- Archivo: [openapi.yaml](openapi.yaml), OpenAPI 3.0.3, validado con `swagger-cli validate`.
- Cubre Auth, solicitudes (público y gestión), candidatos, evaluaciones, perfiles, auditoría, RPC de postulación,
  Storage (`cvs` y `curriculums`), las dos Edge Functions y el webhook de Apps Script.
- Seguridad: `apiKey` (cabecera `apikey`) y `bearerAuth` (JWT). La extensión `x-roles` indica qué roles usan cada
  operación. Incluye esquemas, ejemplos y códigos 200, 201, 204, 400, 401, 403, 404, 409, 500, 502, 503 y 504.
- Vista en vivo: ruta pública **`/api-docs`** (enlace en el login). Lee el mismo YAML, agrupa por etiqueta,
  permite buscar, expandir cada operación y descargar el archivo. No usa CDN ni herramientas externas.

## 9. Limitaciones conocidas y siguientes pasos

| Limitación | Propuesta |
|---|---|
| CV subidos desde *Nuevo candidato* van al bucket público `curriculums` | Moverlos a `cvs` con URL firmada |
| Cualquier usuario activo puede leer todos los candidatos en la base; la restricción de Operaciones está en la interfaz y en el asistente | Política RLS por rol en `candidatos` |
| Portal sin captcha ni límite de envíos | hCaptcha/Turnstile y rate limit en una Edge Function |
| No hay DELETE de solicitudes ni pantalla para cerrar una oferta (`estado = 'Cerrada'`) | Acción *Cerrar oferta* |
| La migración del portal y las Edge Functions no se han verificado contra el Supabase productivo | Ejecutar en un proyecto de staging y redeplegar `asistente-candidatos` |
| Sin pruebas end-to-end | Playwright sobre staging |
