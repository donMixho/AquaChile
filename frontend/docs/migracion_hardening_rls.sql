-- Hardening de seguridad (auditoría OWASP, diciembre 2026). Ejecutar DESPUÉS de todas las demás
-- migraciones (perfiles, solicitudes, politicas_rls_candidatos, decision_operaciones, portal_ofertas).
-- Idempotente: se puede ejecutar más de una vez. El rol se lee SIEMPRE de app_metadata (lo escribe
-- solo el servidor); nunca de user_metadata, que el propio usuario puede modificar.

-- ---------- 1. Candidatos: lectura por rol ----------
-- Antes: cualquier sesión autenticada (incluso usuarios inactivos u Operaciones) leía TODOS los
-- candidatos con sus datos personales. Ahora: admin y reclutador activos ven todo; Operaciones
-- activo ve solo los candidatos Apto (lo mismo que ya muestra la interfaz).
DROP POLICY IF EXISTS "candidatos_select_autenticados" ON public.candidatos;
DROP POLICY IF EXISTS "candidatos_select_por_rol" ON public.candidatos;
CREATE POLICY "candidatos_select_por_rol"
  ON public.candidatos FOR SELECT TO authenticated
  USING (
    public.usuario_activo() AND (
      (auth.jwt() -> 'app_metadata' ->> 'rol') IN ('admin', 'reclutador')
      OR ((auth.jwt() -> 'app_metadata' ->> 'rol') = 'operaciones' AND estado = 'Apto')
    )
  );

-- Alta y edición: además del rol, el usuario debe estar activo (un usuario desactivado conservaba
-- permisos hasta que expiraba su JWT).
DROP POLICY IF EXISTS "candidatos_insert_rrhh" ON public.candidatos;
CREATE POLICY "candidatos_insert_rrhh"
  ON public.candidatos FOR INSERT TO authenticated
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'rol') IN ('admin', 'reclutador') AND public.usuario_activo());

DROP POLICY IF EXISTS "candidatos_update_rrhh" ON public.candidatos;
CREATE POLICY "candidatos_update_rrhh"
  ON public.candidatos FOR UPDATE TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'rol') IN ('admin', 'reclutador') AND public.usuario_activo())
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'rol') IN ('admin', 'reclutador') AND public.usuario_activo());

DROP POLICY IF EXISTS "candidatos_delete_admin" ON public.candidatos;
CREATE POLICY "candidatos_delete_admin"
  ON public.candidatos FOR DELETE TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'rol') = 'admin' AND public.usuario_activo());

-- ---------- 2. Solicitudes: lectura solo para el equipo activo ----------
-- Antes: USING (true) para cualquier autenticado. El portal público sigue leyendo las ofertas
-- publicadas mediante la política solicitudes_select_publicas (rol anon), que no se toca.
DROP POLICY IF EXISTS solicitudes_select ON public.solicitudes;
CREATE POLICY solicitudes_select ON public.solicitudes
  FOR SELECT TO authenticated
  USING (
    public.usuario_activo()
    AND (auth.jwt() -> 'app_metadata' ->> 'rol') IN ('admin', 'reclutador', 'operaciones')
  );
-- Sin política de DELETE: nadie puede borrar solicitudes desde el cliente (comportamiento deseado).

-- ---------- 3. Storage: CV solo en PDF ----------
UPDATE storage.buckets
SET allowed_mime_types = ARRAY['application/pdf'], file_size_limit = 5242880
WHERE id IN ('cvs', 'curriculums');

DROP POLICY IF EXISTS "cvs_insert_postulacion" ON storage.objects;
CREATE POLICY "cvs_insert_postulacion" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'cvs' AND name ~ '^postulaciones/[0-9a-f]{32}\.pdf$');

-- PENDIENTE (no automatizado aquí para no romper enlaces existentes): el bucket `curriculums` es
-- PÚBLICO; cualquiera con la URL descarga el CV. Recomendado: UPDATE storage.buckets SET public = false
-- WHERE id = 'curriculums'; y servir los archivos con URLs firmadas (createSignedUrl).
