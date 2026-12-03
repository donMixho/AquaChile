# AquaChile · Gestión y Evaluación Psicolaboral (MVP)

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth_%7C_PostgreSQL_%7C_RLS-3ECF8E?logo=supabase&logoColor=white)
![Google Drive](https://img.shields.io/badge/Google_Drive-Apps_Script_Webhook-4285F4?logo=googledrive&logoColor=white)
![Tests](https://img.shields.io/badge/tests-316_passing-brightgreen)
![Karma](https://img.shields.io/badge/Karma-Jasmine-green)

## 🏢 1. Introducción y Guía de Instalación

> **Atajo en Windows:** en la raíz del proyecto, `instalar.bat` instala Node.js (con winget, si falta), las dependencias y crea `frontend/.env` desde `frontend/.env.example`. Luego `iniciar.bat` levanta el sistema y abre el navegador. La base de datos y las Edge Functions siguen los pasos de abajo.

### ¿Qué es AquaChile y qué resuelve este MVP?

**AquaChile** es una compañía de producción acuícola y salmonera con operaciones desde la Región de Los Lagos hasta Magallanes. Este MVP es una aplicación web de **Gestión y Evaluación Psicolaboral** para el área de Reclutamiento y Selección (R&S).

**Problemática:** el proceso se gestionaba de forma manual y dispersa entre **MS Forms, planillas Excel, Planner y OneDrive**. Eso generaba información duplicada, seguimiento difícil y datos sensibles repartidos en varias herramientas.

**Solución:** una plataforma web **centralizada y segura**, con **una interfaz distinta para cada rol**, que permite:

- Registrar candidatos y solicitudes de cargo en una base de datos única (Supabase).
- Crear automáticamente una carpeta de Google Drive por candidato.
- **Asignar** cada candidato a un reclutador responsable y a una solicitud de cargo.
- **Entrevistar** (por videollamada o presencial) con apuntes que se guardan solos, y decidir *Apto / No apto*.
- Entregar a Operaciones los candidatos aptos para que **seleccione o descarte** con un motivo.
- Dar a la jefatura un resumen de gestión: avance del proceso, vacantes cubiertas y carga del equipo.
- **Gestionar al equipo**: invitar por correo, marcar ausencias y revocar accesos sin perder el historial.
- Controlar el acceso por roles, con restricciones aplicadas también en la base de datos.

### Guía de instalación (computadora nueva)

1. **Requisitos previos:** [Node.js](https://nodejs.org/) **18 o superior**, [Git](https://git-scm.com/) y npm (incluido con Node.js). Para las pruebas y las capturas se necesita además Google Chrome.
2. **Clonar el repositorio y entrar a la carpeta del frontend:**
   ```bash
   git clone https://github.com/donMixho/AquaChile.git
   cd AquaChile/frontend
   ```
3. **Instalar dependencias:**
   ```bash
   npm install
   ```
4. **Configurar las variables de entorno:** crear el archivo `.env` dentro de `frontend/` con:
   ```env
   VITE_SUPABASE_URL=https://<tu-proyecto>.supabase.co
   VITE_SUPABASE_ANON_KEY=<tu-anon-key>
   VITE_GOOGLE_DRIVE_WEBHOOK_URL=https://script.google.com/macros/s/<id>/exec
   VITE_DRIVE_SUBIR_INFORMES=true
   ```
   > `VITE_GOOGLE_DRIVE_WEBHOOK_URL` es opcional: sin ella el sistema funciona igual, pero no crea carpetas en Drive. El Web App de Apps Script debe estar desplegado con acceso **"Cualquier persona"**. `VITE_DRIVE_SUBIR_INFORMES=true` (opcional) guarda el PDF de la entrevista en la carpeta del candidato al finalizarla; actívala solo después de actualizar el Apps Script con `docs/apps_script_informes.gs`.
5. **Preparar la base de datos:** en el SQL Editor de Supabase, ejecutar **uno por uno y en este orden**. Se pega el *contenido* de cada archivo (no su nombre) y cada uno debe terminar en «Success»:
   1. `docs/schema.sql`
   2. `docs/migracion_estado_candidatos.sql`
   3. `docs/migracion_drive_folder_url.sql`
   4. `docs/migracion_solicitudes.sql`
   5. `docs/politicas_rls_candidatos.sql`
   6. `docs/asignar_roles_usuarios.sql` (asigna el rol de cada usuario en `app_metadata`)
   7. `docs/migracion_perfiles.sql` (equipo: rol y estado de cada persona; endurece las políticas de candidatos)
   8. `docs/migracion_asignacion.sql` (responsable y solicitud de cada candidato)
   9. `docs/migracion_evaluaciones.sql` (apuntes y modalidad de las entrevistas)
   10. `docs/migracion_decision_operaciones.sql` (decisión de Operaciones sobre los aptos)
   11. `docs/migracion_auditoria.sql` (registro de auditoría inalterable de los cambios en datos sensibles)
   12. `docs/migracion_cv_texto.sql` (texto de los CV en PDF, para que el Asistente IA busque por su contenido)

   Después de ejecutarlos, cada usuario debe cerrar sesión y volver a entrar para renovar su token. Si falta alguna migración, la pantalla afectada lo avisa con el nombre exacto del archivo que hay que ejecutar.
6. **Gestión del equipo (invitar y bloquear personas):** requiere desplegar la Edge Function, porque usa la clave `service_role` que nunca debe estar en el navegador:
   ```bash
   supabase functions deploy admin-usuarios
   supabase secrets set SITE_URL=https://tu-dominio.cl
   ```
   Además, en Supabase > Authentication > URL Configuration, agregar `https://tu-dominio.cl/definir-contrasena` a las URL de redirección permitidas.
7. **Asistente IA (opcional):** requiere desplegar la Edge Function y cargar la clave del modelo (ver sección «Asistente Inteligente»):
   ```bash
   supabase functions deploy asistente-candidatos
   supabase secrets set LLM_API_KEY=tu-clave
   ```
8. **Iniciar el servidor de desarrollo:**
   ```bash
   npm run dev
   ```
   Vite sirve la aplicación en `http://localhost:5173`. Si se edita `.env`, hay que reiniciar este comando.

## 📁 2. Estructura del Proyecto

```text
frontend/
├── README.md
├── index.html
├── package.json
├── vite.config.js
├── tailwind.config.js         # tokens de color aqua-*
├── postcss.config.js
├── eslint.config.js
├── karma.conf.js              # Karma + Jasmine + cobertura
├── docker-compose.yml
├── supabase/
│   └── functions/
│       ├── admin-usuarios/    # Edge Function: invitar y bloquear personas (service_role)
│       └── asistente-candidatos/  # Edge Function: Asistente IA con filtrado por rol
├── scripts/
│   └── vista-previa/          # genera las capturas del README con datos de muestra (npm run capturas)
├── .env                       # variables VITE_* (no se versiona)
├── public/
│   ├── favicon.svg
│   └── logo-aquachile.png
├── docs/
│   ├── schema.sql
│   ├── migracion_estado_candidatos.sql
│   ├── migracion_drive_folder_url.sql
│   ├── migracion_solicitudes.sql
│   ├── politicas_rls_candidatos.sql
│   ├── asignar_roles_usuarios.sql
│   ├── migracion_perfiles.sql
│   ├── migracion_asignacion.sql
│   ├── migracion_evaluaciones.sql
│   ├── migracion_decision_operaciones.sql
│   ├── migracion_auditoria.sql
│   ├── apps_script_informes.gs  # código a pegar en el Apps Script para guardar el PDF en Drive
│   ├── DOCUMENTO_COBERTURA_TESTING.md
│   ├── HOJA_DE_RUTA_Y_ESPECIFICACIONES_TECNICAS.md
│   └── imagenes/              # login y pantalla de inicio de cada rol
└── src/
    ├── main.jsx
    ├── App.jsx                # rutas y protección por permiso
    ├── index.css
    ├── components/
    │   ├── Layout.jsx         # menú superior (reclutador y operaciones)
    │   ├── AdminLayout.jsx    # navegación lateral del administrador
    │   ├── PorRol.jsx         # elige estructura, inicio y redirecciones según el rol
    │   ├── ProtectedRoute.jsx
    │   ├── LogoAquaChile.jsx
    │   ├── MetricCard.jsx
    │   ├── BarrasHorizontales.jsx
    │   ├── ListaEvaluaciones.jsx
    │   ├── Modal.jsx
    │   ├── Alerta.jsx
    │   ├── BotonIcono.jsx
    │   ├── BotonInformePdf.jsx    # descarga el PDF de una entrevista guardada
    │   ├── Iconos.jsx
    │   ├── InsigniaEstado.jsx
    │   ├── InsigniaSolicitud.jsx
    │   └── __tests__/
    ├── context/
    │   ├── AuthContext.jsx    # sesión y rol
    │   ├── permisos.js        # fuente única de roles y permisos (RBAC)
    │   └── __tests__/
    ├── pages/
    │   ├── Login.jsx
    │   ├── DefinirContrasena.jsx   # destino del correo de invitación
    │   ├── AdminResumen.jsx        # inicio del admin: avance, equipo, solicitudes
    │   ├── AdminSeguimiento.jsx    # supervisión de candidatos, asignación y eliminación
    │   ├── AdminEquipo.jsx         # invitar, ausentar o inactivar personas
    │   ├── AdminAuditoria.jsx      # registro de auditoría (solo administrador)
    │   ├── MiBandeja.jsx           # inicio del reclutador
    │   ├── Entrevista.jsx          # apuntes de la entrevista con autoguardado
    │   ├── Aptos.jsx               # inicio de Operaciones: seleccionar o descartar
    │   ├── Dashboard.jsx           # inicio genérico de respaldo
    │   ├── Candidatos.jsx
    │   ├── NuevoCandidato.jsx
    │   ├── Solicitudes.jsx
    │   ├── NuevaSolicitud.jsx
    │   ├── DetalleSolicitud.jsx
    │   ├── DetalleEvaluacion.jsx   # pantalla antigua; su ruta redirige a Entrevista
    │   └── __tests__/
    ├── services/
    │   ├── supabaseClient.js
    │   ├── candidatosService.js    # candidatos, asignación y decisión de Operaciones
    │   ├── solicitudesService.js
    │   ├── equipoService.js        # perfiles e invitaciones
    │   ├── evaluacionesService.js  # entrevistas
    │   ├── auditoriaService.js     # lectura del registro de auditoría
    │   ├── erroresBase.js          # traduce «falta ejecutar migración» a un mensaje claro
    │   ├── driveService.js         # Webhook de Google Apps Script: carpeta e informe PDF
    │   └── __tests__/
    ├── utils/
    │   ├── rut.js             # formateo y validación de RUT (módulo 11)
    │   ├── telefono.js        # formateo y validación de móviles chilenos
    │   ├── informePdf.js      # informe PDF de la entrevista (jsPDF, estilo acta/contrato)
    │   └── __tests__/
    └── test/
        ├── helpers.jsx
        └── supabaseClientStub.js
```

> Las pruebas viven junto al código, en carpetas `__tests__/`.

## 🛠️ 3. Herramientas y Tecnologías

| Capa | Tecnología | Uso en el proyecto |
| :--- | :--- | :--- |
| **Frontend** | **React 19** + React Router | Interfaz y navegación protegida por permisos |
| | **Vite** | Servidor de desarrollo y compilación de producción |
| | **Tailwind CSS 4** | Estilos y tokens de color corporativos |
| **Backend y nube** | **Supabase Auth** | Inicio de sesión, invitaciones y roles (`app_metadata.rol`) |
| | **Supabase PostgreSQL** | Candidatos, solicitudes, perfiles del equipo y entrevistas |
| | **Row Level Security (RLS) y triggers** | Restringen lectura, edición, asignación, decisión y borrado en la base |
| | **Supabase Edge Functions** | `admin-usuarios`: invita y bloquea personas con la clave `service_role`. `asistente-candidatos`: consulta al modelo de lenguaje con los datos permitidos para cada rol |
| | **Supabase Storage** | Almacenamiento de currículums (CV) |
| | **Google Apps Script Webhook** | Crea la carpeta de Google Drive de cada candidato y guarda en ella el informe PDF |
| **Documentos** | **jsPDF** | Genera en el navegador el informe PDF de la entrevista (los datos no salen a servicios externos) |
| **Calidad** | **Karma** + **Jasmine** | Ejecución de pruebas unitarias en Chrome Headless |
| | React Testing Library | Pruebas de componentes y vistas |
| | ESLint | Análisis estático del código |

## 🎨 4. Paleta de Colores

La identidad visual se define con tokens `aqua-*` en `tailwind.config.js` (fondos y acentos) y se complementa con colores de estado de Tailwind. Se prioriza el alto contraste y la legibilidad: fondos claros, texto oscuro y un único color de acción.

| Token | Color | Uso |
| :--- | :--- | :--- |
| `aqua-blue` | `#5A6B81` | Títulos, texto principal y bordes de botones secundarios |
| `aqua-dark` | `#3A4B5C` | Encabezado, pie de página y navegación lateral del administrador |
| `aqua-orange` | `#F26522` | Acción principal: botones, pestañas activas y acentos |
| `aqua-light` | `#FBF9F6` | Fondo general de la aplicación |
| Blanco / grises (`slate`) | `#FFFFFF` y escala gris | Tarjetas, tablas, bordes y texto secundario |

> **Accesibilidad:** el naranja de marca sobre fondo claro tiene un contraste de 3,15:1, insuficiente para texto pequeño. Por eso los **enlaces de texto** usan `orange-700` (`#C2410C`, 5,18:1). El naranja de marca se reserva para botones, íconos y acentos.

**Colores de estado** (siempre con ícono y texto, no solo color):

| Estado | Color |
| :--- | :--- |
| Pendiente / Abierta | Naranja suave |
| En proceso | Azul suave |
| Apto / Seleccionado | Verde |
| No apto | Rojo |
| Descartado / Cerrada | Gris |

## 🖼️ 5. Previsualización del Sistema

Cada rol tiene su propia estructura y su propia pantalla de inicio.

### Inicio de sesión

![Pantalla de Login AquaChile](docs/imagenes/login.png)

### Administrador: Resumen de gestión

Navegación lateral con tres entradas: **Resumen**, **Seguimiento** y **Equipo y accesos**. Muestra el avance de los candidatos por etapa (cada etapa lleva a Seguimiento ya filtrada), los candidatos que esperan evaluación, un aviso cuando hay candidatos **sin responsable**, el estado del equipo y las vacantes cubiertas de cada solicitud.

![Inicio del Administrador](docs/imagenes/inicio-admin.png)

### Reclutador: Mi bandeja

Solo lo que tiene que hacer hoy: primero las entrevistas en curso, luego las que aún no empieza, y un registro corto de lo ya resuelto. Desde cada fila entra a la entrevista con **Entrevistar** o **Continuar**.

![Inicio del Reclutador](docs/imagenes/inicio-reclutador.png)

### Operaciones: Aptos por decidir

Recibe únicamente a los candidatos que Reclutamiento dejó como aptos. Puede abrir el resumen de la entrevista y decidir **Seleccionar** o **Descartar** (con motivo); lo ya decidido queda registrado y puede reconsiderarse.

![Inicio de Operaciones](docs/imagenes/inicio-operaciones.png)

> Las capturas usan **datos de muestra inventados** (nombres, RUT y correos ficticios) y no se conectan a ningún Supabase. Para regenerarlas después de un cambio de interfaz: `npm run capturas` (requiere Google Chrome; si no está en la ruta habitual, definir la variable `CHROME_BIN`). Se guardan en `docs/imagenes/`.

## 👥 6. Control de Acceso y Roles (RBAC)

| Rol | Correo | Contraseña | Qué hace |
| :--- | :--- | :--- | :--- |
| **Administrador** | `admin@aquachile.cl` | `AquaAdmin#2026_Secure` | Jefatura. Ve el **Resumen** de gestión, hace **Seguimiento** de todos los candidatos (filtra, abre el detalle, **asigna responsable y solicitud**, y es el único que puede **eliminar**, siempre desde el detalle), puede abrir **solicitudes de cargo**, y gestiona el **Equipo y accesos**: invita personas por correo y las deja activas, ausentes o inactivas, y consulta el **registro de Auditoría**. Interfaz con navegación lateral. No hace el trabajo operativo (registrar candidatos, entrevistar) ni decide sobre los aptos. |
| **Reclutador** | `reclutador@aquachile.cl` | `AquaReclut#2026_Secure` | Trabaja desde **Mi bandeja**, donde ve los candidatos que tiene asignados o que él mismo registró (en *Candidatos* puede cambiar a «Todos»). Registra candidatos y solicitudes, y realiza la **entrevista** (videollamada con enlace de Google Meet o presencial con lugar) con apuntes que se guardan solos; al finalizar decide *Apto* o *No apto*, y descarga el **informe PDF** de la entrevista. **No elimina ni asigna.** |
| **Operaciones** | `operaciones@aquachile.cl` | `AquaOps#2026_Secure` | Recibe a los *Aptos* en **Aptos por decidir**, lee el resumen de la entrevista y decide **Seleccionar** o **Descartar** (con motivo). Sin crear, editar, entrevistar ni eliminar. Solo ve los apuntes de candidatos ya aptos y puede descargar su informe PDF. |

> ⚠️ Estas credenciales son de demostración para el MVP. En un entorno real deben cambiarse y no publicarse en el repositorio. Las personas nuevas se dan de alta por **invitación por correo** (ellas crean su propia contraseña), no con contraseñas compartidas.

**Matriz de permisos**

| Acción | Admin | Reclutador | Operaciones |
| :--- | :---: | :---: | :---: |
| Ver Resumen / Inicio propio | ✅ | ✅ | ✅ |
| Ver todos los candidatos y solicitudes | ✅ | ✅ | ✅ (candidatos) |
| Crear solicitud de cargo | ✅ | ✅ | ❌ |
| Registrar y editar candidatos | ❌ | ✅ | ❌ |
| Entrevistar y decidir Apto / No apto | ❌ | ✅ | ❌ |
| Seleccionar o descartar a un apto | ❌ | ❌ | ✅ |
| Asignar responsable y solicitud | ✅ | ❌ | ❌ |
| Invitar, ausentar o inactivar personas | ✅ | ❌ | ❌ |
| Eliminar candidato (confirmando con el nombre) | ✅ | ❌ | ❌ |
| Descargar el PDF de la entrevista | ✅ (finalizadas) | ✅ (también borrador) | ✅ (aptos) |
| Ver el registro de auditoría | ✅ | ❌ | ❌ |

> La matriz describe lo que cada rol puede hacer **desde la interfaz**. A nivel de base de datos el administrador conserva acceso amplio como respaldo; Operaciones y reclutador quedan limitados por las políticas y los triggers.

**Estados de una persona del equipo**

| Estado | Acceso | Uso |
| :--- | :--- | :--- |
| **Activo** | Normal | Trabaja con normalidad |
| **Ausente** | Se conserva | Vacaciones o licencia; el admin puede reasignar sus casos abiertos |
| **Inactivo** | Revocado al instante | Desvinculación; se desactiva y no se borra, para conservar el historial de quién evaluó o decidió |

**Cómo funciona:** el rol se lee de `app_metadata.rol` en Supabase Auth, un campo que solo puede escribir el backend. En el frontend, `src/context/permisos.js` es la fuente única de permisos: las rutas (`ProtectedRoute`), el menú y los botones consultan permisos y no nombres de rol, y `components/PorRol.jsx` decide la estructura y el inicio de cada rol. En la base de datos, las políticas RLS y los triggers validan cada operación: la asignación y el borrado exigen `rol = admin`; la decisión de Operaciones solo se acepta sobre candidatos *Apto* y solo en sus propias columnas; las entrevistas de candidatos aún no aptos no son visibles para Operaciones. Además, las políticas comprueban que el perfil de la persona no esté **inactivo**: un token ya emitido deja de servir en cuanto se revoca el acceso.

## 📖 7. Historia de Usuario: del requerimiento al ingreso

Esta historia sigue un caso completo, de principio a fin. Los nombres son ficticios.

| Persona | Rol | Qué necesita |
| :--- | :--- | :--- |
| **Marcela Soto** | Administrador (jefatura de R&S) | Ver el avance, repartir el trabajo y controlar los accesos |
| **Camila Rojas** | Reclutador | Saber a quién entrevistar y registrar cada entrevista |
| **Jorge Paredes** | Operaciones (jefe de planta) | Elegir entre los candidatos ya aptos |
| **Valentina Muñoz** | Candidata (no usa el sistema) | Postular y ser entrevistada |

**Historia general.** *Como jefatura de R&S, quiero que cada persona vea y haga solo lo que le toca, para cubrir las vacantes con un proceso ordenado y con registro de quién decidió qué.*

### Paso 0 · Alta del equipo

> **Como** Marcela, **quiero** invitar a Camila y a Jorge por correo, **para** que cada uno cree su propia contraseña.

- En **Equipo y accesos**: nombre, correo y rol, y *Enviar invitación*.
- Camila abre el enlace del correo, crea su contraseña y entra.
- **Listo cuando:** la persona aparece como *Activo* con su rol.

### Paso 1 · Nace una necesidad

> **Como** Marcela, **quiero** crear una solicitud de cargo, **para** saber cuántas vacantes hay que cubrir.

- Jorge pide 3 operarios para el turno de noche. Marcela crea la solicitud con 3 vacantes.
- **Listo cuando:** el Resumen la muestra como *Abierta*, con «0 de 3 vacantes cubiertas».

### Paso 2 · Se registra a la candidata

> **Como** Camila, **quiero** registrar a Valentina con su CV, **para** tenerla en una base única.

- Con *+ Nuevo candidato*, Camila llena los datos y sube el CV. El sistema valida RUT, correo y teléfono, y crea la carpeta de Drive solo.
- Valentina queda **Pendiente** y a nombre de Camila.
- **Listo cuando:** Valentina aparece en *Mi bandeja* de Camila y de nadie más.

### Paso 3 · Se asigna y se vincula

> **Como** Marcela, **quiero** vincular a Valentina con la solicitud y reasignarla si hace falta, **para** que todo candidato tenga vacante y responsable.

- En **Seguimiento**, Marcela abre a Valentina y elige la solicitud.
- Si un candidato queda sin dueño, el Resumen avisa y enlaza a *Asignar*.
- **Listo cuando:** solo Marcela puede asignar. Si Camila lo intenta, la base de datos lo rechaza.

### Paso 4 · Se entrevista

> **Como** Camila, **quiero** una ficha de entrevista con los datos ya cargados, **para** no copiar nada ni perder apuntes.

- En *Mi bandeja*, **Entrevistar**. Se elige **Videollamada** (Meet o enlace) o **Presencial** (lugar).
- Camila llena la ficha y las observaciones. **Todo se guarda solo.** Al primer guardado, Valentina pasa a **En proceso**.
- Al final elige **Apto** o **No apto** y pulsa *Finalizar entrevista* (pide observaciones). Queda en solo lectura.
- Puede bajar el informe en PDF cuando quiera. Al finalizar, el PDF definitivo se guarda en la carpeta de Drive (si está activado).
- **Listo cuando:** quedan guardados los apuntes, el resultado, quién entrevistó y cuándo.

### Paso 5 · Operaciones decide

> **Como** Jorge, **quiero** leer la entrevista de cada apto y decidir, **para** incorporar a quien mejor calza con mi turno.

- Valentina, ya **Apta**, aparece en *Aptos por decidir*. Jorge abre **Ver entrevista**.
- Pulsa **Seleccionar** o **Descartar** (con motivo). **Reconsiderar** deshace la decisión.
- Jorge también puede bajar el PDF de la entrevista.
- Jorge solo ve entrevistas de candidatos aptos.
- **Listo cuando:** la vacante cuenta como cubierta («1 de 3») y queda registrado quién decidió y cuándo.

### Paso 6 · La jefatura supervisa

> **Como** Marcela, **quiero** ver el avance de un vistazo, **para** detectar atrasos sin revisar caso por caso.

- El **Resumen** muestra candidatos por etapa, los que llevan más tiempo esperando y las vacantes cubiertas. Cada etapa enlaza a *Seguimiento* ya filtrada.
- Si Diego, otro reclutador, sale de vacaciones, Marcela lo marca **Ausente** y usa **Reasignar** para repartir sus casos.
- En **Auditoría** ve quién creó, cambió o eliminó registros. No se puede editar ni borrar.
- **Listo cuando:** una persona ausente conserva su acceso, pero sus casos pasan a otra.

### Paso 7 · Alguien deja la empresa

> **Como** Marcela, **quiero** quitar el acceso a quien se va sin perder lo que hizo, **para** proteger los datos y conservar el historial.

- Marcela marca a la persona como **Inactivo** y confirma. Pierde el acceso al instante, incluso con sesión abierta.
- **Listo cuando:** la persona no se borra y sigue figurando en lo que evaluó o decidió.

**Estado del candidato a lo largo del flujo**

| Etapa | Estado | Quién lo cambia |
| :--- | :--- | :--- |
| Registrado | Pendiente | Reclutador (al registrar) |
| Entrevista iniciada | En proceso | El sistema, al primer guardado de la entrevista |
| Entrevista finalizada | Apto / No apto | Reclutador |
| Decisión sobre los aptos | Seleccionado / Descartado | Operaciones |

## 🤖 Asistente Inteligente de Reclutamiento

Un chat flotante (esquina inferior derecha) disponible para **admin, reclutador y Operaciones**. Permite preguntar en lenguaje natural, por ejemplo «candidatos con experiencia en maquinaria o planta» o «¿quiénes están Aptos pendientes de decisión?». Cuando la respuesta menciona a un candidato, incluye un enlace «Ver ficha» (el reclutador va a su entrevista; el admin, a Seguimiento; Operaciones, a Candidatos).

**Cómo protege los datos**
- El filtrado por rol ocurre en la Edge Function `asistente-candidatos`, **antes** de llamar al modelo: Operaciones solo recibe candidatos *Apto* y sus entrevistas. Lo que no se envía, el modelo no lo puede revelar.
- La función valida el JWT de la sesión, rechaza perfiles *Inactivos* y lee el rol de `app_metadata.rol`.
- El contexto que recibe el modelo no incluye RUT, teléfono ni correo.
- El *system prompt* obliga a responder solo con el contexto, a no inventar datos, a rechazar temas ajenos al sistema y a ignorar órdenes escondidas en los datos.

**Búsqueda en currículums.** Al registrar un candidato con CV en PDF, el navegador extrae su texto (máx. 6.000 caracteres, con `pdfjs-dist`) y lo guarda en `candidatos.cv_texto`. Si el PDF no se puede leer, el candidato se guarda igual. Requiere ejecutar `docs/migracion_cv_texto.sql`; los candidatos ya registrados no tienen texto de CV.

**Activación (desde `frontend/`)**
```bash
supabase functions deploy asistente-candidatos
supabase secrets set LLM_API_KEY=tu-clave
# Opcional; por defecto OpenAI y gpt-4o-mini. Sirve cualquier endpoint con formato OpenAI (Groq, Gemini compatible, etc.):
supabase secrets set LLM_API_URL=https://api.openai.com/v1/chat/completions LLM_MODEL=gpt-4o-mini
```
Sin `LLM_API_KEY` el chat muestra que el asistente aún no está configurado y el resto de la aplicación no se ve afectado.

**Criterios explícitos, limitaciones y revisión humana.** El asistente ordena y resume según criterios visibles (experiencia declarada, estado del proceso, competencias evaluadas y texto del CV); no puntúa personas por características protegidas ni toma decisiones. Sus respuestas pueden ser incompletas si el CV no se pudo leer o la información no está registrada. **Toda recomendación requiere revisión humana obligatoria**: la decisión final siempre la registra una persona (reclutador u Operaciones) y queda en la auditoría.

## 🌐 Portal público de ofertas y postulación sin login

- **`/ofertas`**: listado público de las solicitudes de cargo publicadas (el admin las publica u oculta con `BotonPublicacion`).
- **`/ofertas/:id/postular`**: formulario sin cuenta, con validación de **RUT por Módulo 11**, correo, teléfono chileno y CV (PDF/DOC/DOCX, máx. 5 MB).
- El CV se guarda en un **bucket privado** de Supabase Storage; el equipo lo abre con URL firmada temporal (`EnlaceCv`). Migración: `docs/migracion_portal_ofertas.sql`.

## 📘 Documentación de la API (`/api-docs`)

Especificación **OpenAPI 3.0.3** en `docs/openapi.yaml`, navegable de forma interactiva en `/api-docs` (tablas, Edge Functions, esquemas y códigos de error). Detalle de integración en `docs/DOCUMENTO_TECNICO_INTEGRACION.md` y guía de uso en `docs/MANUAL_USUARIO.md`.

## ✉️ Mensajería interna Admin → Equipo

Desde el **Resumen de gestión**, el admin envía un mensaje o tarea a *Reclutamiento*, *Operaciones* o *Todo el equipo*. Cada destinatario lo ve en un bloque compacto **«Mensajes de Jefatura / Admin»** en su inicio (`Mi bandeja` / `Aptos por decidir`) y puede marcarlo como leído. Tabla `mensajes_internos` con RLS (`docs/migracion_mensajes.sql`); si la tabla aún no existe, el servicio usa `localStorage` como respaldo para que la demo nunca falle.

## 📄 Informes PDF duales y auditoría

- **Informe dual (Ley 21.719 de protección de datos personales):** versión **interna** completa (competencias, observaciones, dictamen) y versión **para el candidato** sin observaciones internas, aplicando minimización y finalidad.
- **Auditoría inalterable:** tabla alimentada por triggers, sin `UPDATE`/`DELETE` permitidos; solo el admin la consulta en `/auditoria`.

## 🧩 Arquitectura de servicios estandarizada

| Servicio (`src/services/`) | Rol | Sin configuración |
| :--- | :--- | :--- |
| `supabase.jsx` | Re-exporta el cliente de `supabaseClient.js` | Error claro si faltan las variables |
| `google_drive.jsx` | Re-exporta `driveService.js` (carpetas e informes vía Apps Script) | Omite la subida sin bloquear |
| `google_calendar.jsx` | Agenda entrevista/Meet con `fecha_hora` y correo del candidato vía `VITE_CALENDAR_WEBHOOK_URL` | Modo respaldo: enlace prellenado de Google Calendar |
| `llm.jsx` | Cliente de la Edge Function `asistente-candidatos` | Mensaje «asistente no configurado» |
| `resend.jsx` | Correos transaccionales con Resend (`VITE_RESEND_API_KEY`) y plantillas | Respuesta simulada (`simulado: true`) |
| `mensajesService.js` | Mensajería interna | Respaldo en `localStorage` |

**Migraciones SQL nuevas:** `docs/migracion_portal_ofertas.sql`, `docs/migracion_mensajes.sql` (además de las existentes de perfiles, asignación, auditoría y `cv_texto`).

## 🧪 8. Pruebas Unitarias y Calidad

El proyecto cuenta con **316 pruebas unitarias** que pasan en verde, ejecutadas con **Karma + Jasmine** y React Testing Library. Cubren páginas, componentes, servicios, validación de RUT y teléfono, y el control de roles: la estructura y el inicio de cada rol, los permisos del admin, el reclutador y Operaciones, la asignación, la entrevista con autoguardado, la decisión de Operaciones, la gestión del equipo el registro de auditoría, la generación del informe PDF, la subida a Drive, el portal público y la postulación, la documentación OpenAPI, la mensajería interna, los servicios de Calendar y Resend (con modo respaldo) y los mensajes cuando falta una migración.

| Comando | Descripción |
| :--- | :--- |
| `npm test` | Ejecuta las 316 pruebas unitarias en Chrome Headless y genera la cobertura. |
| `npm run lint` | Análisis estático con ESLint (0 errores y 0 advertencias). |
| `npm run build` | Compilación de producción con Vite. |
| `npm run capturas` | Regenera las capturas del README con datos de muestra (requiere Chrome). |

## 🔄 9. Diagrama de Flujo del Proyecto

```mermaid
flowchart TD
    Z([Admin]) -->|Abre solicitud de cargo| S[(Solicitud: vacantes)]
    A([Reclutador]) -->|Registra candidato| B[(Supabase DB)]
    B -->|Webhook Apps Script| C[Carpeta en Google Drive]
    B --> D[/Estado: Pendiente, a nombre del reclutador/]
    Z -->|Vincula con la solicitud y reasigna| D
    D -->|Reclutador inicia la entrevista| E[/Estado: En proceso/]
    E -->|Videollamada o presencial, con apuntes| F{Resultado}
    F -->|Apto| G[/Estado: Apto/]
    F -->|No apto| H[/Estado: No apto/]
    G -->|Operaciones lee la entrevista| J{Decisión}
    J -->|Seleccionar| K[/Seleccionado: cubre una vacante/]
    J -->|Descartar con motivo| L[/Descartado/]
    K --> I[Resumen del admin: avance y vacantes cubiertas]
    H --> I
    L --> I
```

## 🆕 10. Novedades de esta versión y próximos pasos

**Novedades**

- **Una interfaz por rol:** el administrador trabaja con navegación lateral y un resumen de gestión; el reclutador con su bandeja; Operaciones con los aptos por decidir.
- **Equipo y accesos:** invitación por correo, estados Activo / Ausente / Inactivo, revocación inmediata y reasignación de casos.
- **Asignación:** responsable y solicitud por candidato, con vacantes cubiertas en el Resumen.
- **Entrevista:** ficha precargada, videollamada (Google Meet) o presencial, autoguardado y cierre con decisión.
- **Decisión de Operaciones:** seleccionar o descartar con motivo, protegida en la base de datos.
- **Separación de funciones:** el admin supervisa; el reclutador opera; Operaciones decide. Un solo camino para entrevistar (la pantalla antigua de evaluación redirige a la entrevista).
- **Informe PDF de la entrevista:** documento A4 con logo, redactado como acta (cláusulas numeradas, texto justificado y firmas) con los datos del candidato, la entrevista, las competencias, las observaciones y el dictamen. Se descarga desde la entrevista, Aptos por decidir y Seguimiento, y puede guardarse en la carpeta de Drive del candidato.
- **Registro de auditoría:** tabla inalterable alimentada por triggers; solo el administrador la lee (`/auditoria`).
- **Dependencias:** `npm audit fix` eliminó las vulnerabilidades altas; quedan 8 moderadas solo en herramientas de desarrollo.
- **Seguridad:** triggers y políticas RLS que respaldan cada restricción de la interfaz y comprueban que la persona no esté inactiva.
- **Mensajes claros:** si falta una migración, la pantalla indica qué archivo ejecutar.
- **Accesibilidad y estilo:** enlaces de texto con contraste suficiente, y sin bordes de color gruesos ni emojis como íconos en las pantallas nuevas.

**Pendiente y próximos pasos**

- **Carta de resultado al candidato:** un documento breve (sin observaciones ni puntajes) que una persona confirme enviar después de la decisión de Operaciones. Requiere un servicio de envío de correos. El informe completo es interno y no se envía al candidato.
- **Auditoría ampliada:** registrar intentos de inicio de sesión fallidos y descargas de informes.
- **Etapa de contacto e incorporación** tras *Seleccionado* (por ejemplo: Por contactar → Contactado → Ingresó), para que una vacante figure como cubierta cuando la persona realmente ingresa.
- **Agenda de entrevistas:** fecha y hora, y creación de la reunión de Meet con invitación automática por correo (la columna `fecha_hora` ya está preparada).
- **Reabrir una entrevista finalizada**, con permiso del administrador, para corregir una decisión equivocada.
- **Retirar pantallas heredadas** (`Dashboard.jsx` y `DetalleEvaluacion.jsx` ya no son parte del flujo).
- **Contraste de los botones naranjas:** el texto blanco sobre `#F26522` tiene 3,15:1; para llegar a 4,5:1 habría que oscurecer el color de los botones (decisión de marca).
- **Producción:** cambiar las credenciales de demostración, definir `SITE_URL` y desplegar la aplicación para que esté disponible 24/7.
