import { supabase } from './supabaseClient';

// Mensajería interna Admin -> Equipo. Usa la tabla `mensajes_internos` (docs/migracion_mensajes.sql);
// si aún no existe o falla la red, guarda y lee en localStorage (o memoria) para que la demo nunca se caiga.

export const DESTINATARIOS = ['reclutador', 'operaciones', 'todos'];
export const ETIQUETAS_DESTINATARIO = { reclutador: 'Reclutamiento', operaciones: 'Operaciones', todos: 'Todo el equipo' };
export const CLAVE_LOCAL = 'aquachile_mensajes_internos';
const TABLA = 'mensajes_internos';

let memoria = [];

const leerLocal = () => {
  try {
    const crudo = globalThis.localStorage?.getItem(CLAVE_LOCAL);
    return crudo ? JSON.parse(crudo) : memoria;
  } catch {
    return memoria;
  }
};

const guardarLocal = (lista) => {
  memoria = lista;
  try {
    globalThis.localStorage?.setItem(CLAVE_LOCAL, JSON.stringify(lista));
  } catch {
    // Sin localStorage (modo privado): queda en memoria.
  }
};

export const limpiarMensajesLocales = () => {
  memoria = [];
  try {
    globalThis.localStorage?.removeItem(CLAVE_LOCAL);
  } catch {
    // nada
  }
};

export const validarMensaje = ({ destinatario_rol, asunto, contenido } = {}) => {
  if (!DESTINATARIOS.includes(destinatario_rol)) return 'Elige un destinatario válido.';
  if (!String(asunto ?? '').trim()) return 'Escribe un asunto.';
  if (String(asunto).trim().length > 120) return 'El asunto admite hasta 120 caracteres.';
  if (!String(contenido ?? '').trim()) return 'Escribe el mensaje.';
  if (String(contenido).trim().length > 2000) return 'El mensaje admite hasta 2000 caracteres.';
  return null;
};

const ordenar = (lista) => [...lista].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

// Devuelve { ok, mensaje, origen: 'supabase' | 'local' } o { ok: false, error }.
export const enviarMensaje = async (datos, remitente = {}) => {
  const error = validarMensaje(datos);
  if (error) return { ok: false, error };

  const registro = {
    remitente_correo: remitente.correo ?? 'admin@aquachile.cl',
    remitente_rol: remitente.rol ?? 'admin',
    destinatario_rol: datos.destinatario_rol,
    asunto: datos.asunto.trim(),
    contenido: datos.contenido.trim(),
    leido: false
  };

  try {
    const { data, error: errorBase } = await supabase.from(TABLA).insert(registro).select().single();
    if (errorBase || !data) throw errorBase ?? new Error('sin datos');
    return { ok: true, mensaje: data, origen: 'supabase' };
  } catch {
    const local = { ...registro, id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, created_at: new Date().toISOString() };
    guardarLocal([local, ...leerLocal()]);
    return { ok: true, mensaje: local, origen: 'local' };
  }
};

const paraRol = (rol) => (m) => m.destinatario_rol === rol || m.destinatario_rol === 'todos';

// Mensajes dirigidos a un rol (incluye los enviados a "todos"), más recientes primero.
export const obtenerMensajes = async (rol) => {
  const locales = leerLocal().filter(paraRol(rol));
  try {
    const { data, error } = await supabase
      .from(TABLA)
      .select('*')
      .in('destinatario_rol', [rol, 'todos'])
      .order('created_at', { ascending: false });
    if (error || !Array.isArray(data)) throw error ?? new Error('respuesta inválida');
    return ordenar([...data.filter(paraRol(rol)), ...locales]);
  } catch {
    return ordenar(locales);
  }
};

export const marcarLeido = async (id) => {
  if (String(id).startsWith('local-')) {
    guardarLocal(leerLocal().map((m) => (m.id === id ? { ...m, leido: true } : m)));
    return { ok: true, origen: 'local' };
  }
  try {
    const { error } = await supabase.from(TABLA).update({ leido: true }).eq('id', id);
    if (error) throw error;
    return { ok: true, origen: 'supabase' };
  } catch {
    return { ok: false, error: 'No se pudo marcar como leído.' };
  }
};
