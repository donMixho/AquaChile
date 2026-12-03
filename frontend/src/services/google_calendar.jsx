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
