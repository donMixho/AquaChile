import { supabase } from './supabaseClient';
import { crearCarpetaDrive } from './driveService';
import { extraerTextoPdf } from '../utils/lectorPdf';
import { normalizarNombre } from '../utils/nombre';
import { formatearRut } from '../utils/rut';
import { formatearTelefono } from '../utils/telefono';
import { TIPOS_CV, extensionDe, validarCv } from '../utils/validacionPostulacion';

export const BUCKET_CV_POSTULACION = 'cvs';

const MENSAJE_GENERICO = 'No se pudo enviar la postulación. Inténtalo nuevamente en unos minutos.';
const CODIGO_REGLA_DE_NEGOCIO = 'P0001'; // RAISE EXCEPTION de postular_a_oferta: mensaje apto para mostrar
const CODIGO_FUNCION_AUSENTE = 'PGRST202';

// getRandomValues (y no randomUUID) para que funcione también al abrir la demo por http en la red local.
const identificadorAleatorio = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

// La carpeta Drive es un extra en segundo plano: nunca afecta a la postulación ya registrada.
const asociarCarpeta = async ({ id, token, rut, nombre }) => {
  try {
    const folderUrl = await crearCarpetaDrive({
      rut,
      nombre: `${nombre}_${id}`,
      nombreCarpeta: `${rut} - ${nombre}_${id}`
    });
    if (folderUrl) {
      await supabase.rpc('vincular_carpeta_postulacion', { p_id: String(id), p_token: token, p_url: folderUrl });
    }
  } catch {
    // Silencioso a propósito.
  }
};

export const postularAOferta = async ({ solicitudId, datos, archivo }) => {
  const errorCv = validarCv(archivo);
  if (errorCv) throw new Error(errorCv);

  const extension = extensionDe(archivo);
  const ruta = `postulaciones/${identificadorAleatorio()}.${extension}`;
  const { error: errorSubida } = await supabase.storage
    .from(BUCKET_CV_POSTULACION)
    .upload(ruta, archivo, { contentType: TIPOS_CV[extension] });
  if (errorSubida) throw new Error('No se pudo subir el currículum. Inténtalo nuevamente.', { cause: errorSubida });

  const nombre = normalizarNombre(datos.nombre);
  const rut = formatearRut(datos.rut);
  const { data, error } = await supabase.rpc('postular_a_oferta', {
    p_solicitud_id: Number(solicitudId),
    p_nombre: nombre,
    p_rut: rut,
    p_email: datos.email.trim().toLowerCase(),
    p_telefono: formatearTelefono(datos.telefono),
    p_cv_ruta: ruta,
    p_cv_texto: await extraerTextoPdf(archivo)
  });

  if (error) {
    if (error.code === CODIGO_REGLA_DE_NEGOCIO) throw new Error(error.message, { cause: error });
    if (error.code === CODIGO_FUNCION_AUSENTE) {
      throw new Error('El portal de postulación aún no está habilitado (falta docs/migracion_portal_ofertas.sql).', { cause: error });
    }
    throw new Error(MENSAJE_GENERICO, { cause: error });
  }

  asociarCarpeta({ id: data.id, token: data.token, rut, nombre });

  return { id: data.id };
};
