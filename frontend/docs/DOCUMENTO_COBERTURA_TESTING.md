# Documento de Cobertura de Testing - AquaChile

**Última ejecución:** 2026-12-03 · rama `leandro` · Chrome Headless 154

## 1. Resumen de resultados

| Indicador | Resultado |
|---|---|
| Pruebas ejecutadas | **297 de 297 exitosas** (0 fallidas, 0 omitidas) |
| Líneas | **93,80 %** (1907 / 2033) |
| Sentencias | 91,29 % (2128 / 2331) |
| Funciones | 89,80 % (599 / 667) |
| Ramas | 81,43 % (1513 / 1858) |
| Lint (`npm run lint`) | Sin errores ni advertencias |
| Build (`npm run build`) | Correcto |

> Antes de agregar la vista `/api-docs` la suite tenía **290/290** pruebas y **93,59 %** de líneas. Las 7 pruebas
> de `ApiDocs.spec.jsx` (sección 4.4) llevan el total a 297 y la cobertura de líneas a 93,80 %.

La métrica más baja es **ramas** (81,43 %): muchas condiciones son de estilo o de datos alternativos
(`nombre_completo ?? nombre`, mensajes de error poco frecuentes de Supabase) y no todas se ejercitan.

## 2. Entorno de pruebas

| Elemento | Herramienta |
|---|---|
| Framework de pruebas | Jasmine 7 (`jasmine-core`) |
| Test runner | Karma 6 (`karma-jasmine`, `karma-chrome-launcher`) en Chrome Headless |
| Empaquetado de los specs | `karma-webpack` + `babel-loader` (preset-env y preset-react) |
| Pruebas de componentes | React Testing Library 16 (`render`, `screen`, `within`, `waitFor`) |
| Interacción de usuario | `@testing-library/user-event` 14 (`user.click`, `user.type`, `user.upload`, `user.keyboard`) |
| Cobertura | `karma-coverage` + `babel-plugin-istanbul` (excluye `__tests__`, `*.spec.*` y `src/test`) |
| Reportes | `karma-spec-reporter` (consola), `coverage/html/index.html` y `coverage/lcov.info` |

Configuración: [karma.conf.js](../karma.conf.js). Los specs están junto al código, en carpetas `__tests__`.

## 3. Comandos reproducibles

Desde la carpeta `frontend/`:

```bash
npm ci                 # instala exactamente las versiones de package-lock.json
npm test               # ejecuta las 297 pruebas una vez y genera la cobertura
npm run lint           # ESLint sobre todo el proyecto
npm run build          # build de producción con Vite
npx @apidevtools/swagger-cli@4 validate docs/openapi.yaml   # valida la especificación OpenAPI
```

- Resumen de cobertura: al final de la salida de `npm test` (`Statements / Branches / Functions / Lines`).
- Detalle por archivo: abrir `coverage/html/index.html` en el navegador.
- Requisito: Google Chrome instalado (Karma lo usa en modo headless). No se necesita red ni Supabase.

## 4. Estrategia de pruebas

### 4.1 Aislamiento del backend

- `karma.conf.js` reemplaza (alias de webpack) `services/supabaseClient.js` por `src/test/supabaseClientStub.js`.
  El stub expone `from`, `rpc`, `storage`, `auth` y `functions`; cada prueba lo espía con `spyOn` y devuelve datos
  de prueba o un error. Así se prueban las páginas y los servicios **reales**, sin red.
- Las variables `VITE_*` se fijan con `DefinePlugin` (webhook ficticio `https://webhook.test/drive`); `fetch` se espía.
- `?raw` de Vite se reproduce con la regla `{ resourceQuery: /raw/, type: 'asset/source' }`, para que la prueba de
  `/api-docs` lea el mismo `docs/openapi.yaml` que usa la aplicación.

### 4.2 Enrutamiento y sesión

- `renderConRouter` (`src/test/helpers`) monta el componente en un `MemoryRouter` con la ruta pedida.
- Las pruebas por rol simulan la sesión con `app_metadata.rol` (`admin`, `reclutador`, `operaciones`).

### 4.3 Criterio de las pruebas de interfaz

Las pruebas nuevas usan `user-event` en lugar de `fireEvent`: escriben, hacen clic y suben archivos como un usuario, y
buscan los elementos por **rol accesible y etiqueta** (`getByRole`, `getByLabelText`). Si una etiqueta o un rol ARIA se
rompe, la prueba falla.

### 4.4 Pruebas del portal público, la gestión de ofertas y la API

**`pages/__tests__/PortalOfertas.spec.jsx` (5 pruebas, sin sesión)**

| # | Caso | Técnica |
|---|---|---|
| P1 | Lista solo las ofertas publicadas y no cerradas | Espía de `supabase.from` y filtros `eq/neq` |
| P2 | Busca por texto sin distinguir tildes; filtra por categoría y modalidad | `user.type`, `user.selectOptions` |
| P3 | El detalle muestra todos los campos, enlaza a postular y se cierra con Escape | `user.click`, `user.keyboard('{Escape}')` |
| P4 | Informa cuando no hay ofertas publicadas | Respuesta vacía |
| P5 | Si falta la migración, el error indica qué archivo SQL ejecutar | Error simulado de PostgREST |

**`pages/__tests__/PostulacionPublica.spec.jsx` (7 pruebas, sin sesión)**

| # | Caso | Técnica |
|---|---|---|
| P6 | Formulario vacío: marca todos los campos obligatorios y no envía nada | `user.click` + `aria-invalid` |
| P7 | Rechaza un RUT con dígito verificador incorrecto | Validación módulo 11 |
| P8 | Rechaza un CV con formato no permitido o de más de 5 MB | `user.upload` con `File` sintético |
| P9 | Sube el CV al bucket `cvs`, llama a `postular_a_oferta` y vincula la carpeta Drive | Espías de `storage` y `rpc` |
| P10 | Muestra el motivo que entrega la base (RUT ya postulado) | Error `P0001` simulado |
| P11 | Si el CV no se puede subir, no registra al postulante | Fallo de `storage.upload` |
| P12 | Una oferta no publicada no admite postulaciones | Oferta con `publicada = false` |

**`pages/__tests__/GestionOfertas.spec.jsx` (8 pruebas, con sesión)**

| # | Caso | Técnica |
|---|---|---|
| P13 | El reclutador publica y despublica desde el listado | `user.click` + `update` espiado |
| P14 | Operaciones consulta, pero no publica ni edita | Rol `operaciones` |
| P15 | Un error al publicar se muestra junto al botón | Fallo simulado |
| P16 | Editar carga la oferta, valida el rango de sueldo y guarda los campos del portal | `user.clear`, `user.type` |
| P17 | El login enlaza al portal público de ofertas | Router en memoria |
| P18 | Un CV privado se abre con un enlace firmado del bucket `cvs` | Espía de `createSignedUrl` |
| P19 | Si no se puede firmar el CV, lo informa | Fallo de firma |
| P20 | El rango salarial cubre los casos sin mínimo o sin máximo | Función pura `utils/oferta.js` |

**`pages/__tests__/ApiDocs.spec.jsx` (7 pruebas)**

| # | Caso | Técnica |
|---|---|---|
| A1 | `openapi.yaml` es OpenAPI 3.0.3, declara `bearerAuth` (JWT) y todos sus `$ref` existen | `js-yaml` + recorrido del árbol |
| A2 | Documenta solicitudes, candidatos, evaluaciones, auditoría, RPC, bucket `cvs` y Edge Functions | Lista de operaciones |
| A3 | `operationId` únicos, etiquetas declaradas; cubre los códigos 200, 201, 400, 401, 403 y 503 | Integridad de la especificación |
| A4 | `/api-docs` agrupa por etiqueta y permite descargar el YAML | RTL |
| A5 | Al abrir la RPC de postulación muestra seguridad, campos, ejemplos y códigos | `user.click` + `aria-expanded` |
| A6 | Una operación interna muestra parámetros, varios ejemplos y roles | `within(region)` |
| A7 | El buscador filtra los endpoints y avisa si no hay coincidencias | `user.type`, `user.clear` |

**`components/__tests__/AsistenteChat.spec.jsx` – prueba 94:** el aviso *"Apoyo orientativo de IA: no toma decisiones
automáticas de contratación o descarte. Requiere revisión humana obligatoria."* permanece visible durante la conversación
y el panel *Criterios y limitaciones* se puede abrir.

## 5. Matriz por módulo

| Área | Archivos de prueba | Qué se verifica |
|---|---|---|
| Portal público y API | `PortalOfertas`, `PostulacionPublica`, `GestionOfertas`, `ApiDocs` | Sección 4.4 |
| Acceso y roles | `Login`, `Roles`, `rolReclutador`, `permisos`, `permisosAdmin`, `PorRol`, `LayoutsPorRol` | Mensajes de error de login, rutas protegidas, menús y permisos por rol |
| Administración | `AdminSeguimiento`, `AdminEquipo`, `Dashboard` | Filtros, reasignación, eliminación con confirmación, invitaciones, revocar acceso, métricas |
| Reclutamiento | `Candidatos`, `NuevoCandidato`, `Solicitudes`, `NuevaSolicitud`, `DetalleSolicitud`, `DetalleEvaluacion` | Altas, validación de RUT/correo/teléfono, filtros, edición, detalle |
| Entrevista e informe | `Entrevista`, `BotonInformePdf`, `informePdf`, `lectorPdf` | Autoguardado, validación al finalizar, PDF interno/candidato de máximo 2 hojas |
| Operaciones | `Aptos` | Seleccionar, descartar con motivo, reconsiderar |
| Asistente IA | `AsistenteChat`, `llm` | Bienvenida por rol, enlaces a fichas, errores del servicio, aviso de revisión humana |
| Servicios | `candidatosService`, `solicitudesService`, `evaluacionesService`, `equipoService`, `auditoriaService`, `driveService`, `erroresBase` | Mapeo de columnas, errores de Supabase traducidos, limpieza del CV si falla el insert, URL firmada |
| Componentes y utilidades | `Layout`, `Componentes`, `BotonIcono`, `InsigniaEstado`, `rut`, `telefono` | Navegación responsiva, accesibilidad, formatos chilenos |

## 6. Límites conocidos

- Las pruebas no se conectan a Supabase real: las políticas RLS, las funciones SQL (`postular_a_oferta`) y las
  Edge Functions se verifican por contrato (lo que el frontend envía y cómo interpreta la respuesta), no contra la base.
- La migración `docs/migracion_portal_ofertas.sql` debe probarse en un proyecto Supabase antes de producción.
- No hay pruebas end-to-end en navegador real (Playwright/Cypress); se proponen como siguiente paso.
