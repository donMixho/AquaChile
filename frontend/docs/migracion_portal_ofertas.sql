-- Portal público de ofertas y postulación sin iniciar sesión.
-- Ejecutar en Supabase > SQL Editor DESPUÉS de migracion_perfiles.sql, migracion_solicitudes.sql,
-- migracion_estado_candidatos.sql y migracion_asignacion.sql. Es idempotente.
--
-- Seguridad: el rol `anon` solo puede (1) leer ofertas publicadas y no cerradas, (2) subir un CV al
-- bucket privado `cvs` y (3) llamar a dos funciones que validan todo en la base. No recibe ningún
-- permiso directo sobre `candidatos`.

DO $$
BEGIN
  IF to_regclass('public.perfiles') IS NULL OR to_regclass('public.solicitudes') IS NULL THEN
    RAISE EXCEPTION 'Ejecuta primero docs/migracion_perfiles.sql y docs/migracion_solicitudes.sql.';
  END IF;
  IF (SELECT count(*) FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'candidatos' AND column_name IN ('estado', 'solicitud_id')) < 2 THEN
    RAISE EXCEPTION 'Ejecuta primero docs/migracion_estado_candidatos.sql y docs/migracion_asignacion.sql.';
  END IF;
END
$$;

-- ---------- 1. Campos de la oferta ----------
ALTER TABLE public.solicitudes
  ADD COLUMN IF NOT EXISTS ubicacion    text,
  ADD COLUMN IF NOT EXISTS modalidad    text CHECK (modalidad IN ('Presencial', 'Híbrida', 'Remota')),
  ADD COLUMN IF NOT EXISTS funciones    text,
  ADD COLUMN IF NOT EXISTS requisitos   text,
  ADD COLUMN IF NOT EXISTS beneficios   text,
  ADD COLUMN IF NOT EXISTS sueldo_min   integer CHECK (sueldo_min >= 0),
  ADD COLUMN IF NOT EXISTS sueldo_max   integer CHECK (sueldo_max >= 0),
  ADD COLUMN IF NOT EXISTS publicada    boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS publicada_en timestamptz;

CREATE OR REPLACE FUNCTION public.fechar_publicacion()
RETURNS trigger
LANGUAGE plpgsql SET search_path = public
AS $$
BEGIN
  IF NOT NEW.publicada THEN
    NEW.publicada_en := NULL;
  ELSIF TG_OP = 'INSERT' OR NOT OLD.publicada THEN
    NEW.publicada_en := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS solicitudes_fechar_publicacion ON public.solicitudes;
CREATE TRIGGER solicitudes_fechar_publicacion
  BEFORE INSERT OR UPDATE ON public.solicitudes
  FOR EACH ROW EXECUTE FUNCTION public.fechar_publicacion();

-- ---------- 2. Políticas de ofertas ----------
GRANT SELECT ON public.solicitudes TO anon;

DROP POLICY IF EXISTS solicitudes_select_publicas ON public.solicitudes;
CREATE POLICY solicitudes_select_publicas ON public.solicitudes
  FOR SELECT TO anon USING (publicada AND estado <> 'Cerrada');

-- Crear, editar y publicar: solo admin y reclutador activos.
DROP POLICY IF EXISTS solicitudes_insert ON public.solicitudes;
CREATE POLICY solicitudes_insert ON public.solicitudes
  FOR INSERT TO authenticated
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'rol') IN ('admin', 'reclutador') AND public.usuario_activo());

DROP POLICY IF EXISTS solicitudes_update ON public.solicitudes;
CREATE POLICY solicitudes_update ON public.solicitudes
  FOR UPDATE TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'rol') IN ('admin', 'reclutador') AND public.usuario_activo())
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'rol') IN ('admin', 'reclutador') AND public.usuario_activo());

-- ---------- 3. Columnas del candidato ----------
ALTER TABLE public.candidatos
  ADD COLUMN IF NOT EXISTS cv_ruta            text,
  ADD COLUMN IF NOT EXISTS cv_texto           text,
  ADD COLUMN IF NOT EXISTS drive_folder_url   text,
  ADD COLUMN IF NOT EXISTS postulacion_token  uuid;

-- ---------- 4. Bucket privado de CV ----------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('cvs', 'cvs', false, 5242880, ARRAY[
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "cvs_insert_postulacion" ON storage.objects;
CREATE POLICY "cvs_insert_postulacion" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'cvs' AND name ~ '^postulaciones/[0-9a-f]{32}\.(pdf|doc|docx)$');

DROP POLICY IF EXISTS "cvs_select_equipo" ON storage.objects;
CREATE POLICY "cvs_select_equipo" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'cvs' AND public.usuario_activo());

-- ---------- 5. Funciones de postulación ----------
CREATE OR REPLACE FUNCTION public.rut_valido(p_rut text)
RETURNS boolean
LANGUAGE plpgsql IMMUTABLE
AS $$
DECLARE
  limpio text := regexp_replace(upper(coalesce(p_rut, '')), '[^0-9K]', '', 'g');
  suma   integer := 0;
  factor integer := 2;
  resto  integer;
BEGIN
  IF limpio !~ '^[0-9]{7,8}[0-9K]$' THEN
    RETURN false;
  END IF;
  FOR i IN REVERSE length(limpio) - 1 .. 1 LOOP
    suma := suma + substr(limpio, i, 1)::integer * factor;
    factor := CASE WHEN factor = 7 THEN 2 ELSE factor + 1 END;
  END LOOP;
  resto := 11 - (suma % 11);
  RETURN right(limpio, 1) = CASE resto WHEN 11 THEN '0' WHEN 10 THEN 'K' ELSE resto::text END;
END;
$$;

CREATE OR REPLACE FUNCTION public.postular_a_oferta(
  p_solicitud_id bigint,
  p_nombre       text,
  p_rut          text,
  p_email        text,
  p_telefono     text,
  p_cv_ruta      text,
  p_cv_texto     text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_oferta public.solicitudes%ROWTYPE;
  v_token  uuid := gen_random_uuid();
  v_id     text;
BEGIN
  SELECT * INTO v_oferta FROM public.solicitudes
  WHERE id = p_solicitud_id AND publicada AND estado <> 'Cerrada';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta oferta ya no recibe postulaciones.';
  END IF;

  IF length(btrim(coalesce(p_nombre, ''))) NOT BETWEEN 3 AND 150 THEN
    RAISE EXCEPTION 'Ingresa tu nombre completo.';
  END IF;
  IF NOT public.rut_valido(p_rut) OR length(p_rut) > 20 THEN
    RAISE EXCEPTION 'El RUT no es válido.';
  END IF;
  IF coalesce(p_email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(p_email) > 100 THEN
    RAISE EXCEPTION 'El correo no es válido.';
  END IF;
  IF regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g') !~ '^9[0-9]{8}$' THEN
    RAISE EXCEPTION 'El teléfono no es válido.';
  END IF;
  IF coalesce(p_cv_ruta, '') !~ '^postulaciones/[0-9a-f]{32}\.(pdf|doc|docx)$'
     OR NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'cvs' AND name = p_cv_ruta)
     OR EXISTS (SELECT 1 FROM public.candidatos WHERE cv_ruta = p_cv_ruta) THEN
    RAISE EXCEPTION 'No se recibió el currículum. Vuelve a adjuntarlo.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.candidatos
    WHERE regexp_replace(upper(rut), '[^0-9K]', '', 'g') = regexp_replace(upper(p_rut), '[^0-9K]', '', 'g')
  ) THEN
    RAISE EXCEPTION 'Ya existe una postulación registrada con este RUT.';
  END IF;

  INSERT INTO public.candidatos
    (nombre_completo, rut, email, telefono, cargo, familia_cargo, estado, solicitud_id, cv_ruta, cv_texto, postulacion_token)
  VALUES
    (btrim(p_nombre), p_rut, lower(p_email), p_telefono, v_oferta.cargo, v_oferta.familia_cargo, 'Pendiente',
     v_oferta.id, p_cv_ruta, left(p_cv_texto, 6000), v_token)
  RETURNING id::text INTO v_id;

  RETURN jsonb_build_object('id', v_id, 'token', v_token);
END;
$$;

-- Guarda el enlace de la carpeta Drive: solo con el token de esa postulación y una única vez.
CREATE OR REPLACE FUNCTION public.vincular_carpeta_postulacion(p_id text, p_token uuid, p_url text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF coalesce(p_url, '') !~ '^https://drive\.google\.com/' THEN
    RAISE EXCEPTION 'Enlace de carpeta no válido.';
  END IF;
  UPDATE public.candidatos SET drive_folder_url = p_url
  WHERE id::text = p_id AND postulacion_token = p_token AND drive_folder_url IS NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.postular_a_oferta(bigint, text, text, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.vincular_carpeta_postulacion(text, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.postular_a_oferta(bigint, text, text, text, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.vincular_carpeta_postulacion(text, uuid, text) TO anon, authenticated;

-- ---------- 6. Oferta de ejemplo publicada (completa las que ya existen y están abiertas) ----------
UPDATE public.solicitudes SET
  publicada   = true,
  ubicacion   = 'Puerto Montt, Región de Los Lagos',
  modalidad   = 'Presencial',
  funciones   = E'Operar las líneas de proceso\nControlar la calidad del producto\nMantener el orden y la higiene del puesto',
  requisitos  = E'Enseñanza media completa\nDisponibilidad para turnos rotativos',
  beneficios  = E'Bus de acercamiento\nCasino en planta\nSeguro complementario',
  sueldo_min  = 600000,
  sueldo_max  = 750000
WHERE titulo = 'Reposición turno noche planta' AND ubicacion IS NULL;

NOTIFY pgrst, 'reload schema';

-- Verificación:
-- SELECT titulo, publicada, publicada_en FROM public.solicitudes;
-- SELECT public.rut_valido('12.345.678-5');  -- true
