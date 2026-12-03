import { supabase } from './supabaseClient';
import { traducirFaltaDeMigracion } from './erroresBase';

export const ESTADOS_SOLICITUD = ['Abierta', 'En proceso', 'Cerrada'];

// Deja siempre un Error con mensaje legible, venga de Supabase (objeto plano) o de la red.
const comoError = (contexto, error) => {
  const legible = traducirFaltaDeMigracion(error, { tabla: 'solicitudes', archivo: 'migracion_portal_ofertas.sql' });
  return new Error(`${contexto}: ${legible?.message ?? 'error desconocido'}`, { cause: error });
};

export const obtenerSolicitudes = async () => {
  try {
    const { data, error } = await supabase
      .from('solicitudes')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data ?? [];
  } catch (error) {
    throw comoError('No se pudieron obtener las solicitudes', error);
  }
};

// Portal público. El filtro se repite aunque la base ya lo imponga a `anon`: un usuario con sesión
// puede leer todas las solicitudes y aquí solo deben verse las publicadas.
export const obtenerOfertasPublicadas = async () => {
  try {
    const { data, error } = await supabase
      .from('solicitudes')
      .select('*')
      .eq('publicada', true)
      .neq('estado', 'Cerrada')
      .order('publicada_en', { ascending: false });
    if (error) throw error;
    return data ?? [];
  } catch (error) {
    throw comoError('No se pudieron obtener las ofertas', error);
  }
};

// Devuelve null cuando el registro no existe, para que la vista muestre el aviso correspondiente.
export const obtenerSolicitudPorId = async (id) => {
  try {
    const { data, error } = await supabase
      .from('solicitudes')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    return data ?? null;
  } catch (error) {
    throw comoError('No se pudo obtener la solicitud', error);
  }
};

const CAMPOS_PORTAL = ['ubicacion', 'modalidad', 'funciones', 'requisitos', 'beneficios'];
const CAMPOS_SUELDO = [['sueldoMin', 'sueldo_min'], ['sueldoMax', 'sueldo_max']];

const aFila = (datos) => ({
  titulo: datos.titulo,
  cargo: datos.cargo,
  familia_cargo: datos.familiaCargo ?? datos.familia_cargo,
  vacantes: Number(datos.vacantes) || 1,
  estado: datos.estado ?? 'Abierta',
  descripcion: datos.descripcion || null
});

const camposPortal = (datos) => ({
  ...Object.fromEntries(CAMPOS_PORTAL.map((campo) => [campo, datos[campo]?.trim() || null])),
  ...Object.fromEntries(CAMPOS_SUELDO.map(([origen, columna]) => [columna, Number(datos[origen]) || null])),
  publicada: Boolean(datos.publicada)
});

export const crearSolicitud = async (datosSolicitud) => {
  // Al crear solo se envían los campos del portal que traen valor.
  const extras = Object.fromEntries(Object.entries(camposPortal(datosSolicitud)).filter(([, valor]) => valor));
  try {
    const { data, error } = await supabase
      .from('solicitudes')
      .insert({ ...aFila(datosSolicitud), ...extras })
      .select()
      .single();
    if (error) throw error;
    return data;
  } catch (error) {
    throw comoError('No se pudo crear la solicitud', error);
  }
};

const actualizar = async (contexto, id, cambios) => {
  try {
    // .select().single() hace fallar un UPDATE que RLS dejó sin efecto.
    const { data, error } = await supabase.from('solicitudes').update(cambios).eq('id', id).select().single();
    if (error) throw error;
    return data;
  } catch (error) {
    throw comoError(contexto, error);
  }
};

export const actualizarSolicitud = (id, datos) =>
  actualizar('No se pudo actualizar la solicitud', id, { ...aFila(datos), ...camposPortal(datos) });

export const cambiarPublicacion = (id, publicada) =>
  actualizar(publicada ? 'No se pudo publicar la oferta' : 'No se pudo despublicar la oferta', id, { publicada });
