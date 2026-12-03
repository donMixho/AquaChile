# Manual de Usuario - Plataforma de Reclutamiento y Evaluación Psicolaboral AquaChile

**Versión:** 1.0 · diciembre 2026
**Dirigido a:** postulantes externos y equipo interno (Administración, Reclutamiento y Operaciones).

---

## Índice

1. [Qué es la plataforma](#1-qué-es-la-plataforma)
2. [Portal público: ver ofertas y postular](#2-portal-público-ver-ofertas-y-postular)
3. [Acceso interno](#3-acceso-interno)
4. [Reclutador: ofertas laborales](#4-reclutador-ofertas-laborales)
5. [Reclutador: candidatos y currículums](#5-reclutador-candidatos-y-currículums)
6. [Reclutador: entrevista psicolaboral](#6-reclutador-entrevista-psicolaboral)
7. [Informe PDF dual](#7-informe-pdf-dual)
8. [Operaciones: decisión final](#8-operaciones-decisión-final)
9. [Administración](#9-administración)
10. [Asistente de IA](#10-asistente-de-ia)
11. [Documentación de la API](#11-documentación-de-la-api)
12. [Preguntas frecuentes y solución de problemas](#12-preguntas-frecuentes-y-solución-de-problemas)

---

## 1. Qué es la plataforma

La plataforma reúne todo el proceso de selección en un solo lugar:

```
Oferta publicada → Postulación con CV → Entrevista psicolaboral → Apto / No apto → Decisión de Operaciones
```

| Perfil | Qué hace |
|---|---|
| **Postulante** (sin cuenta) | Revisa las ofertas abiertas y postula con su CV |
| **Reclutador** | Publica ofertas, registra y entrevista candidatos, emite el informe |
| **Operaciones** | Revisa a los candidatos *Apto* y decide si se seleccionan o descartan |
| **Administrador** | Supervisa el proceso, asigna responsables, gestiona el equipo y revisa la auditoría |

**Requisitos:** navegador actualizado (Chrome, Edge o Firefox) y conexión a internet. La plataforma se adapta a
computador, tablet y celular.

---

## 2. Portal público: ver ofertas y postular

No se necesita cuenta. Entre a **`/ofertas`** o, desde la pantalla de inicio de sesión, haga clic en
**Ver ofertas laborales disponibles**.

### 2.1 Buscar una oferta

1. Escriba en **Buscar ofertas** el cargo, la ciudad o una palabra clave (no importan las tildes ni mayúsculas).
2. Si lo desea, filtre por **Categoría** (familia de cargo) y por **Modalidad** (Presencial, Híbrida o Remota).
3. Haga clic en **Ver detalle** para leer la descripción, funciones, requisitos, beneficios, ubicación y rango de
   sueldo. Cierre el detalle con el botón de cierre o con la tecla `Esc`.

Solo se muestran las ofertas publicadas y abiertas.

### 2.2 Postular

1. En el detalle de la oferta, haga clic en **Postular a este cargo**.
2. Complete el formulario:

   | Campo | Indicaciones |
   |---|---|
   | Nombre completo | Nombre y apellidos |
   | RUT | Con dígito verificador; se valida automáticamente |
   | Correo | Correo de contacto vigente |
   | Teléfono | Número chileno de contacto |
   | CV | Archivo **PDF, DOC o DOCX** de hasta **5 MB** |

3. Haga clic en **Enviar postulación**. Si algún dato está incompleto o es inválido, el campo se marca en rojo con
   la explicación.
4. Al terminar verá el mensaje **¡Postulación enviada!**

**Importante:**
- Se permite **una postulación por RUT**. Si su RUT ya está registrado, el sistema se lo indicará.
- Su CV se guarda en un almacenamiento **privado**: solo el equipo de reclutamiento de AquaChile puede abrirlo.
- Si la oferta deja de estar publicada mientras completa el formulario, la postulación no se registra.

---

## 3. Acceso interno

1. Abra la aplicación (por defecto `http://localhost:5173` en el equipo de demostración, después de ejecutar
   `instalar.bat` una vez e `iniciar.bat`).
2. Ingrese su **correo electrónico** y **contraseña** y haga clic en **Ingresar**.
3. El sistema lo lleva a la pantalla de inicio de su perfil.

Las personas nuevas reciben una invitación por correo y definen su contraseña en la pantalla **Definir contraseña**.

### 3.1 Credenciales de prueba (entorno de demostración)

| Perfil | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@aquachile.cl` | `AquaAdmin#2026_Secure` |
| Reclutador | `reclutador@aquachile.cl` | `AquaReclut#2026_Secure` |
| Operaciones | `operaciones@aquachile.cl` | `AquaOps#2026_Secure` |

> ⚠️ Son cuentas **sintéticas** solo para la demostración. En un entorno productivo deben eliminarse o cambiar su
> contraseña, y nunca deben usarse con datos reales de postulantes.

### 3.2 Mensajes frecuentes al ingresar

| Mensaje | Qué hacer |
|---|---|
| Correo o contraseña incorrectos | Revise los datos; respete mayúsculas y símbolos |
| Tu correo aún no está confirmado | Abra el enlace de la invitación recibida por correo |
| Demasiados intentos | Espere unos minutos antes de volver a intentar |
| No se pudo conectar con el servidor | Revise su conexión o avise al administrador |

Si su acceso fue revocado, no podrá ver ni modificar información aunque tenga la sesión abierta.

---

## 4. Reclutador: ofertas laborales

Menú del reclutador: **Inicio · Solicitudes · Candidatos**.

### 4.1 Crear una oferta

1. Vaya a **Solicitudes** y haga clic en **+ Nueva Solicitud**.
2. Complete: **Título**, **Cargo**, **Familia de Cargo**, **Vacantes**, **Modalidad**, **Ubicación**,
   **Sueldo mínimo** y **Sueldo máximo** (CLP; el mínimo no puede superar al máximo), **Descripción**,
   **Funciones principales**, **Requisitos** y **Beneficios**.
3. Marque **Publicar en el portal público de ofertas** si quiere que se vea de inmediato en `/ofertas`.
4. Haga clic en **Crear Solicitud**.

### 4.2 Publicar, retirar y editar

- En el listado, la columna **Portal** muestra si la oferta está publicada. Use **Publicar** o **Despublicar**.
- Para modificar una oferta, use el ícono de edición del listado o **Editar oferta** en su detalle; luego
  **Guardar cambios**.
- Las pestañas del listado filtran las solicitudes por estado.

Operaciones puede consultar las solicitudes, pero no crearlas, editarlas ni publicarlas.

---

## 5. Reclutador: candidatos y currículums

### 5.1 Bandeja y listado

- En **Inicio** (*Mi bandeja*) verá los candidatos a su cargo con el botón **Entrevistar** o **Continuar**.
- En **Candidatos** alterne entre **Mis candidatos** y **Todos**. Los postulantes que llegan desde el portal aún no
  tienen responsable: aparecen en **Todos**.

### 5.2 Registrar un candidato manualmente

1. Haga clic en **+ Nuevo candidato**.
2. Ingrese sus datos personales, el cargo y la familia de cargo, y adjunte su CV.
3. Guarde. El candidato queda en estado *Pendiente*; el administrador puede vincularlo a una solicitud desde
   Seguimiento.

### 5.3 Abrir un currículum de forma segura

- Los CV recibidos por el portal se abren con un **enlace privado temporal** (válido por una hora). Si el enlace
  vence, vuelva a hacer clic en el CV para generar uno nuevo.
- Si el sistema no logra generar el enlace, mostrará un aviso; intente de nuevo o contacte al administrador.
- No descargue CV en equipos compartidos ni los reenvíe por canales no autorizados.

---

## 6. Reclutador: entrevista psicolaboral

1. Desde *Mi bandeja* o el listado, haga clic en **Entrevistar** (o **Continuar** si ya empezó).
2. Elija la modalidad:
   - **Videollamada**: pegue el enlace y use **Abrir videollamada**, o **Crear reunión en Meet**.
   - **Presencial**: indique el lugar.
3. Registre **Estudios**, **Experiencia relevante**, **Disponibilidad**, **Turnos y traslado** y
   **Pretensión de renta**.
4. Evalúe las **Competencias** en una escala de 1 a 5.
5. Escriba las **Observaciones y conclusiones**.
6. Marque el resultado: **Apto** o **No apto**.
7. Haga clic en **Finalizar entrevista**. Es obligatorio indicar el resultado y escribir observaciones.

El formulario se **guarda automáticamente** mientras escribe (verá *Borrador guardado*). Puede salir y retomarlo.
Antes de finalizar puede usar **Descargar borrador en PDF**.

---

## 7. Informe PDF dual

Cada entrevista genera un informe en dos versiones, de máximo **dos hojas**:

| Versión | Contenido | Cómo se obtiene |
|---|---|---|
| **Interna** | Todo el detalle, incluidas las observaciones y conclusiones del entrevistador | Botones **Descargar PDF de la entrevista** (entrevista y Seguimiento) |
| **Candidato** | Resultado y datos de la evaluación, **sin observaciones internas** | Se envía por correo al candidato **después de la decisión de Operaciones**, si la empresa activó el envío y el candidato tiene carpeta en Drive |

La versión interna es confidencial: no debe entregarse al candidato.

---

## 8. Operaciones: decisión final

Menú de Operaciones: **Por decidir · Candidatos**. Operaciones solo trabaja con candidatos evaluados como **Apto**.

1. En **Aptos por decidir**, use **Ver entrevista** para revisar la evaluación.
2. Elija una acción:
   - **Seleccionar**: el candidato queda seleccionado.
   - **Descartar**: escriba el **Motivo del descarte** y confirme con **Confirmar descarte**.
3. Las decisiones pasan a **Ya decididos**. Si se equivocó, use **Reconsiderar**.

Tras la decisión, y si está configurado, el candidato recibe por correo su versión del informe.

---

## 9. Administración

Menú del administrador: **Resumen · Seguimiento · Equipo y accesos · Auditoría**.

### 9.1 Resumen

Indicadores del proceso, candidatos sin responsable, candidatos por estado y las últimas solicitudes. Use
**Ver todas** para entrar al listado de **Solicitudes** (crear, editar y publicar ofertas, igual que el reclutador)
y **Gestionar accesos** para ir al equipo.

### 9.2 Seguimiento de candidatos

1. Filtre con los botones de **estado**, con **Buscar por nombre, RUT o cargo**, por familia de cargo y por
   responsable.
2. Seleccione un candidato para abrir su panel de detalle, donde puede:
   - Cambiar el **Responsable** o la **Solicitud de cargo**.
   - Abrir **Ver currículum** o la **Carpeta en Drive**.
   - **Descargar PDF de la entrevista** (cuando el resultado es Apto o No apto).
   - **Eliminar candidato**: escriba su nombre para confirmar y haga clic en **Sí, eliminar**. La acción no se puede
     deshacer.

### 9.3 Equipo y accesos

- **Invitar persona**: ingrese nombre, correo y perfil (Reclutador u Operaciones) y haga clic en
  **Enviar invitación**.
- Estados: **Activo**, **Ausente** e **Inactivo**. Para quitar el acceso use **Sí, revocar**.
- **Reasignar**: traspase los candidatos de una persona ausente o inactiva a otra.

### 9.4 Auditoría

Registro de solo lectura de los cambios en candidatos, solicitudes, evaluaciones y perfiles. Filtre por **Tabla** y
**Acción**. Se muestran los últimos 200 registros, con quién hizo el cambio, cuándo y qué campos cambiaron (no
muestra los valores, para proteger datos personales).

---

## 10. Asistente de IA

Disponible para Administración, Reclutamiento y Operaciones con el botón **Abrir asistente**.

**Cómo usarlo**

1. Escriba una pregunta en lenguaje natural, por ejemplo: *"¿Qué candidatos pendientes hay para Operario de
   Procesos?"* o *"Resume la experiencia de los aptos de esta semana"*. También puede usar las sugerencias rápidas.
2. Revise la respuesta. Cada candidato citado tiene un enlace **Ver ficha** para comprobar la información.
3. Use la opción de limpiar para empezar una conversación nueva.

**Reglas de uso responsable**

- El asistente es un **apoyo orientativo**: **no decide** contrataciones ni descartes. Así lo recuerda el aviso
  permanente: *"Apoyo orientativo de IA: No toma decisiones automáticas de contratación o descarte. Requiere revisión
  humana obligatoria."*
- Cada respuesta indica los **criterios usados**, sus **limitaciones** y recuerda la revisión humana. El panel
  **Criterios y limitaciones** explica qué datos usa y cuáles no.
- No recibe RUT, teléfono ni correo, y tiene prohibido usar edad, sexo, nacionalidad, salud, religión o afiliación
  como criterio.
- Operaciones solo obtiene información de candidatos *Apto*.
- Puede equivocarse: verifique siempre en la ficha del candidato antes de actuar.

Si aparece un mensaje de servicio no disponible, el asistente no está configurado o el proveedor no responde; el
resto de la plataforma sigue funcionando.

---

## 11. Documentación de la API

Para equipos técnicos: la ruta pública **`/api-docs`** (enlace *Documentación de la API (OpenAPI)* en el inicio de
sesión) muestra todos los endpoints agrupados por tema, con su seguridad, parámetros, ejemplos y códigos de respuesta.
Permite buscar y descargar el archivo `openapi.yaml`.

---

## 12. Preguntas frecuentes y solución de problemas

| Situación | Solución |
|---|---|
| No veo una oferta en el portal | Debe estar **publicada** y no cerrada. Revise la columna *Portal* en Solicitudes |
| El portal indica que falta una migración | El administrador técnico debe ejecutar `docs/migracion_portal_ofertas.sql` en Supabase |
| Un postulante no aparece en *Mis candidatos* | Los postulantes del portal no tienen responsable: búsquelo en **Todos** o asígnelo desde Seguimiento |
| El enlace del CV dejó de funcionar | Los enlaces privados vencen en una hora; haga clic nuevamente en el CV |
| No puedo finalizar la entrevista | Falta marcar Apto/No apto o escribir observaciones |
| No aparece *Descargar PDF de la entrevista* | Solo se muestra cuando la entrevista tiene resultado Apto o No apto |
| El candidato no recibió su informe | Se envía solo tras la decisión de Operaciones y si el envío por correo y la carpeta Drive están configurados |
| No puedo entrar aunque la contraseña es correcta | Su acceso puede estar inactivo; contacte al administrador |

**Soporte:** contacte al administrador de la plataforma de su área.
