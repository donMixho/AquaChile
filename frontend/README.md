# AquaChile · Gestión y Evaluación Psicolaboral

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth_%7C_PostgreSQL_%7C_RLS-3ECF8E?logo=supabase&logoColor=white)
![Tests](https://img.shields.io/badge/tests-326_passing-brightgreen)

Aplicación web para el área de Reclutamiento y Selección de AquaChile. Reemplaza el trabajo disperso
en MS Forms, Excel, Planner y OneDrive por una sola plataforma segura, con una vista para cada rol.

## Qué hace

- **Portal público de ofertas:** cualquier persona ve las ofertas y postula con su CV (PDF), sin cuenta.
- **Candidatos y solicitudes:** registro centralizado; cada candidato tiene su carpeta en Google Drive.
- **Entrevistas:** apuntes con autoguardado, agenda en Google Calendar (.ics) y resultado Apto / No apto.
- **Informes PDF:** versión interna (con observaciones y puntajes) y versión para el candidato (sin ellos).
- **Correos:** el candidato recibe su resultado (No apto al cerrar la entrevista; Seleccionado o Descartado por Operaciones).
- **Operaciones:** recibe solo los candidatos Apto y decide con un motivo.
- **Administración:** resumen de gestión, equipo, asignaciones, auditoría y mensajes al equipo.
- **Asistente IA:** busca y filtra candidatos en lenguaje natural, solo con los datos que el rol puede ver.

## Roles

| Rol | Puede |
|---|---|
| **Admin** | Ver el resumen, gestionar el equipo, asignar casos, eliminar candidatos, ver auditoría y enviar mensajes. |
| **Reclutador** | Crear solicitudes, registrar y editar candidatos, entrevistar y descargar informes. |
| **Operaciones** | Ver solo candidatos Apto y seleccionarlos o descartarlos. |

![Inicio de sesión](docs/imagenes/login.png)

## Instalación rápida (Windows)

1. En la raíz del proyecto ejecuta `instalar.bat` (instala dependencias y crea `frontend/.env`).
2. Completa `frontend/.env`:
   ```env
   VITE_SUPABASE_URL=https://<proyecto>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon-key>
   VITE_GOOGLE_DRIVE_WEBHOOK_URL=https://script.google.com/macros/s/<id>/exec   # opcional
   VITE_DRIVE_SUBIR_INFORMES=true       # opcional: guarda el PDF en Drive
   VITE_ENVIAR_INFORME_CORREO=true      # opcional: envía el resultado al candidato
   VITE_DRIVE_ELIMINAR_CARPETAS=true    # opcional: borra la carpeta al eliminar al candidato
   ```
   Las opciones de Drive y correo requieren pegar `docs/apps_script_informes.gs` en el Apps Script.
3. Ejecuta `iniciar.bat` (o `cd frontend && npm run dev`) y abre `http://localhost:5173`.

### Base de datos (SQL Editor de Supabase, en este orden)

`schema.sql` → `migracion_estado_candidatos.sql` → `migracion_drive_folder_url.sql` →
`migracion_solicitudes.sql` → `politicas_rls_candidatos.sql` → `asignar_roles_usuarios.sql` →
`migracion_perfiles.sql` → `migracion_asignacion.sql` → `migracion_evaluaciones.sql` →
`migracion_decision_operaciones.sql` → `migracion_auditoria.sql` → `migracion_cv_texto.sql` →
`migracion_portal_ofertas.sql` → `migracion_mensajes.sql` → **`migracion_hardening_rls.sql`**

Todos están en `frontend/docs/`. Después, cada usuario cierra sesión y vuelve a entrar.

### Edge Functions

```bash
npx supabase functions deploy admin-usuarios
npx supabase functions deploy asistente-candidatos
npx supabase secrets set LLM_API_KEY=<clave> LLM_MODEL=<modelo> LLM_API_URL=<url-chat-completions>
```

## Seguridad

- **Roles en la base de datos (RLS):** todas las tablas tienen Row Level Security. El rol se lee de
  `app_metadata` (solo lo escribe el servidor), nunca de `user_metadata`. Operaciones solo puede leer
  candidatos Apto y un usuario desactivado pierde el acceso de inmediato.
- **Secretos fuera del navegador:** la clave `service_role` y la del modelo de IA viven solo en las
  Edge Functions. Ninguna clave privada usa el prefijo `VITE_`.
- **Archivos:** el CV solo se acepta en PDF (extensión y tipo MIME `application/pdf`), máximo 5 MB,
  validado en la pantalla, en el servicio y en el bucket. Los CV del portal van a un bucket privado.
- **Entradas:** validación de RUT (módulo 11), correo, teléfono y largo máximo; la base repite las
  validaciones. Las consultas usan parámetros, sin concatenar texto del usuario.
- **XSS:** no se usa `dangerouslySetInnerHTML` ni `eval`.
- **Asistente IA:** solo lectura (buscar, filtrar, resumir). Un filtro bloquea antes de llamar al
  modelo los intentos de SQL, de modificar o eliminar datos y de pedir datos personales (RUT, correo,
  teléfono) o de cuentas. Los CV se tratan como datos no confiables para evitar *prompt injection*, y
  no responde temas ajenos a la selección de AquaChile.
- **Privacidad:** los informes citan la Ley N° 19.628 y la Ley N° 21.719; el PDF del candidato no
  incluye observaciones internas ni puntajes. Los cambios sensibles quedan en un log de auditoría.

## Pruebas

```bash
cd frontend
npm test        # 326 pruebas (Karma + Jasmine)
npm run lint
npm run build
```

## Tecnologías

React 19 · Vite 8 · Tailwind CSS 4 · Supabase (Auth, PostgreSQL, RLS, Storage, Edge Functions) ·
Google Apps Script (Drive y correo) · jsPDF · Karma + Jasmine.
