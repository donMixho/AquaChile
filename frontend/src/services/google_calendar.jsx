// frontend/src/services/google_calendar.jsx
import { supabase } from './supabase';

const WEBHOOK_URL = import.meta.env?.VITE_GOOGLE_DRIVE_WEBHOOK_URL || '';

/**
 * Genera una URL directa para agregar la entrevista a Google Calendar.
 */
export function generarUrlGoogleCalendar({
  titulo = 'Entrevista Laboral - AquaChile',
  fechaHoraISO,
  duracionMinutos = 45,
  modalidad = 'Videollamada (Google Meet)',
  ubicacion = 'Google Meet',
  candidatoNombre = '',
  candidatoCorreo = '',
  detallesExtra = '',
}) {
  const inicio = fechaHoraISO ? new Date(fechaHoraISO) : new Date();
  if (Number.isNaN(inicio.getTime())) {
    throw new Error('Formato de fecha_hora inválido');
  }
  const fin = new Date(inicio.getTime() + duracionMinutos * 60000);

  const formatGCalDate = (date) =>
    date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

  const descripcion = [
    `Candidato: ${candidatoNombre}`,
    `Modalidad: ${modalidad}`,
    candidatoCorreo ? `Correo: ${candidatoCorreo}` : '',
    detallesExtra,
  ]
    .filter(Boolean)
    .join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${titulo} - ${candidatoNombre}`.trim(),
    dates: `${formatGCalDate(inicio)}/${formatGCalDate(fin)}`,
    details: descripcion,
    location: modalidad.toLowerCase().includes('presencial')
      ? ubicacion || 'Oficina Central AquaChile, Puerto Montt'
      : 'Google Meet (Videollamada)',
  });

  if (candidatoCorreo) {
    params.append('add', candidatoCorreo);
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Agenda una entrevista actualizando la columna `fecha_hora` en la base de datos
 * y sincronizando el evento con Google Calendar / Meet mediante Webhook.
 */
export async function agendarEntrevistaCalendar(
  {
    candidatoId,
    entrevistaId,
    fecha_hora,
    modalidad = 'meet', // 'meet' | 'presencial'
    ubicacion = 'Oficina Puerto Montt',
    candidatoNombre = 'Candidato',
    candidatoCorreo = '',
    notas = '',
  } = {},
  { supabaseClient = supabase, fetchImpl = fetch } = {}
) {
  try {
    if (!fecha_hora) {
      throw new Error('El campo fecha_hora es obligatorio para agendar la entrevista.');
    }

    const fechaValida = new Date(fecha_hora);
    if (Number.isNaN(fechaValida.getTime())) {
      throw new Error('La fecha_hora proporcionada no es válida.');
    }

    const fechaISO = fechaValida.toISOString();
    const meetLinkFallback =
      modalidad === 'meet'
        ? `https://meet.google.com/lookup/aquachile-${String(candidatoId || 'entrevista').slice(0, 8)}`
        : null;

    // 1. Guardar fecha_hora en Supabase (intenta en candidatos o entrevistas según la estructura activa)
    let dbResult = null;
    if (candidatoId && supabaseClient) {
      const { data, error } = await supabaseClient
        .from('candidatos')
        .update({ fecha_hora: fechaISO })
        .eq('id', candidatoId)
        .select();

      if (!error) dbResult = data;
    }

    if (entrevistaId && supabaseClient) {
      await supabaseClient
        .from('entrevistas')
        .update({ fecha_hora: fechaISO })
        .eq('id', entrevistaId);
    }

    // 2. Generar link de calendario y notificar al Webhook de Google Apps Script si está activo
    const calendarUrl = generarUrlGoogleCalendar({
      fechaHoraISO: fechaISO,
      modalidad: modalidad === 'meet' ? 'Videollamada (Google Meet)' : 'Presencial',
      ubicacion: modalidad === 'meet' ? meetLinkFallback : ubicacion,
      candidatoNombre,
      candidatoCorreo,
      detallesExtra: notas,
    });

    let webhookData = null;
    if (WEBHOOK_URL) {
      try {
        const res = await fetchImpl(WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            accion: 'agendar_entrevista',
            candidatoId,
            fecha_hora: fechaISO,
            modalidad,
            ubicacion: modalidad === 'meet' ? meetLinkFallback : ubicacion,
            candidatoNombre,
            candidatoCorreo,
            notas,
          }),
        });
        webhookData = await res.json().catch(() => null);
      } catch (errWebhook) {
        console.warn('[google_calendar.jsx] Webhook no disponible, usando enlace directo:', errWebhook.message);
      }
    }

    return {
      ok: true,
      fecha_hora: fechaISO,
      modalidad,
      meetLink: webhookData?.meetLink || meetLinkFallback,
      calendarUrl,
      dbResult,
    };
  } catch (error) {
    console.error('[google_calendar.jsx] Error al agendar entrevista:', error.message);
    return {
      ok: false,
      error: error.message,
    };
  }
}

export default {
  agendarEntrevistaCalendar,
  generarUrlGoogleCalendar,
};

// --- API modular (validación + modo respaldo) ---
// Agenda entrevistas/reuniones (Google Calendar + Meet). Si existe VITE_CALENDAR_WEBHOOK_URL envía el
// evento a ese webhook (Apps Script o backend con OAuth); si no, responde en modo respaldo controlado
// con un enlace de Google Calendar prellenado, sin romper el flujo.

const DURACION_MIN = 45;
const emailValido = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email ?? '').trim());

const configPorDefecto = () => ({ webhookUrl: import.meta.env?.VITE_CALENDAR_WEBHOOK_URL ?? '' });

const formatoGoogle = (fecha) => fecha.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export const validarEvento = ({ fecha_hora, correo_candidato } = {}) => {
  const fecha = new Date(fecha_hora);
  if (!fecha_hora || Number.isNaN(fecha.getTime())) return 'La fecha y hora de la entrevista no es válida.';
  if (!emailValido(correo_candidato)) return 'El correo del candidato no es válido.';
  return null;
};

export const construirEvento = ({ fecha_hora, correo_candidato, titulo, descripcion, duracion_min = DURACION_MIN }) => {
  const inicio = new Date(fecha_hora);
  const fin = new Date(inicio.getTime() + duracion_min * 60000);
  return {
    titulo: titulo?.trim() || 'Entrevista AquaChile',
    descripcion: descripcion ?? '',
    inicio: inicio.toISOString(),
    fin: fin.toISOString(),
    invitados: [String(correo_candidato).trim().toLowerCase()],
    conMeet: true
  };
};

export const enlaceCalendarioManual = (evento) => {
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: evento.titulo,
    dates: `${formatoGoogle(new Date(evento.inicio))}/${formatoGoogle(new Date(evento.fin))}`,
    details: evento.descripcion,
    add: evento.invitados.join(',')
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
};

// Devuelve { ok, modo: 'webhook' | 'respaldo', evento, enlace, meetUrl? } o { ok: false, error }.
export const agendarEntrevista = async (datos, { config = configPorDefecto(), fetchFn = globalThis.fetch } = {}) => {
  const error = validarEvento(datos);
  if (error) return { ok: false, error };

  const evento = construirEvento(datos);
  const enlace = enlaceCalendarioManual(evento);

  if (!config.webhookUrl) return { ok: true, modo: 'respaldo', evento, enlace };

  try {
    const r = await fetchFn(config.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ accion: 'agendar_entrevista', ...evento })
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const cuerpo = await r.json().catch(() => ({}));
    return { ok: true, modo: 'webhook', evento, enlace: cuerpo.htmlLink ?? enlace, meetUrl: cuerpo.meetUrl ?? null };
  } catch {
    // El webhook falló: se entrega el enlace manual para no bloquear al reclutador.
    return { ok: true, modo: 'respaldo', evento, enlace, aviso: 'No se pudo contactar al calendario; usa el enlace manual.' };
  }
};

// --- Agendamiento desde la pantalla de entrevista: enlace prellenado + invitación .ics ---

const DURACION_ENTREVISTA_MIN = 45;
const LUGAR_POR_DEFECTO = 'Oficina AquaChile';

const datosEvento = ({ candidatoNombre = '', candidatoEmail = '', cargo = '', fechaHora, modalidad = 'Videollamada', enlaceMeet = '', lugar = '' } = {}) => {
  const inicio = new Date(fechaHora);
  if (!fechaHora || Number.isNaN(inicio.getTime())) throw new Error('La fecha y hora de la entrevista no es válida.');
  const fin = new Date(inicio.getTime() + DURACION_ENTREVISTA_MIN * 60000);
  const presencial = String(modalidad).toLowerCase().includes('presencial');
  const ubicacion = presencial ? (String(lugar).trim() || LUGAR_POR_DEFECTO) : (String(enlaceMeet).trim() || 'Google Meet');
  const nombre = String(candidatoNombre).trim() || 'Candidato';
  return {
    inicio,
    fin,
    ubicacion,
    email: String(candidatoEmail).trim(),
    titulo: `Entrevista AquaChile - ${nombre}${cargo ? ` (${String(cargo).trim()})` : ''}`,
    descripcion: [
      `Entrevista psicolaboral con ${nombre}.`,
      cargo ? `Cargo: ${String(cargo).trim()}` : '',
      `Modalidad: ${presencial ? 'Presencial' : 'Videollamada'}`,
      `${presencial ? 'Lugar' : 'Enlace'}: ${ubicacion}`,
      `Duración estimada: ${DURACION_ENTREVISTA_MIN} minutos.`
    ].filter(Boolean).join('\n')
  };
};

export const generarEnlaceGoogleCalendar = (datos) => {
  const e = datosEvento(datos);
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: e.titulo,
    dates: `${formatoGoogle(e.inicio)}/${formatoGoogle(e.fin)}`,
    details: e.descripcion,
    location: e.ubicacion
  });
  if (e.email) p.append('add', e.email);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
};

// Texto escapado según RFC 5545 (barra invertida, punto y coma, coma y saltos de línea).
const escaparIcs = (texto) => String(texto).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

export const generarIcsEntrevista = (datos, ahora = new Date()) => {
  const e = datosEvento(datos);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AquaChile//Reclutamiento//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:entrevista-${e.inicio.getTime()}-${Math.random().toString(36).slice(2, 10)}@aquachile`,
    `DTSTAMP:${formatoGoogle(ahora)}`,
    `DTSTART:${formatoGoogle(e.inicio)}`,
    `DTEND:${formatoGoogle(e.fin)}`,
    `SUMMARY:${escaparIcs(e.titulo)}`,
    `DESCRIPTION:${escaparIcs(e.descripcion)}`,
    `LOCATION:${escaparIcs(e.ubicacion)}`,
    ...(e.email ? [`ATTENDEE;ROLE=REQ-PARTICIPANT;RSVP=TRUE:mailto:${e.email}`] : []),
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
};

export const descargarIcsEntrevista = (datos) => {
  const blob = new Blob([generarIcsEntrevista(datos)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'invitacion_entrevista_aquachile.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};
