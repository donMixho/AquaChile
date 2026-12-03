// Correos transaccionales vía Resend API. Sin VITE_RESEND_API_KEY retorna una respuesta simulada
// controlada (simulado: true) para no romper el flujo en demo. En producción conviene mover la clave
// a una Edge Function: toda variable VITE_ queda visible en el navegador.

export const RESEND_URL = 'https://api.resend.com/emails';
const REMITENTE = 'AquaChile Reclutamiento <onboarding@resend.dev>';
const emailValido = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email ?? '').trim());

const configPorDefecto = () => ({
  apiKey: import.meta.env?.VITE_RESEND_API_KEY ?? '',
  remitente: import.meta.env?.VITE_RESEND_FROM ?? REMITENTE
});

const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const PLANTILLAS = {
  postulacion_recibida: ({ nombre, cargo }) => ({
    asunto: `Recibimos tu postulación a ${cargo}`,
    html: `<p>Hola ${escapar(nombre)}, recibimos tu postulación a <strong>${escapar(cargo)}</strong>. Te contactaremos pronto.</p>`
  }),
  entrevista_agendada: ({ nombre, fecha, enlace }) => ({
    asunto: 'Tu entrevista en AquaChile',
    html: `<p>Hola ${escapar(nombre)}, tu entrevista quedó agendada para el ${escapar(fecha)}.</p>${enlace ? `<p><a href="${escapar(enlace)}">Unirse</a></p>` : ''}`
  })
};

export const validarCorreo = ({ para, asunto, html } = {}) => {
  const lista = [].concat(para ?? []);
  if (lista.length === 0 || !lista.every(emailValido)) return 'Destinatario inválido.';
  if (!String(asunto ?? '').trim()) return 'Falta el asunto.';
  if (!String(html ?? '').trim()) return 'Falta el contenido.';
  return null;
};

// Devuelve { ok, id, simulado } o { ok: false, error }. Nunca lanza.
export const enviarCorreo = async (datos, { config = configPorDefecto(), fetchFn = globalThis.fetch } = {}) => {
  const error = validarCorreo(datos);
  if (error) return { ok: false, error };

  if (!config.apiKey) return { ok: true, simulado: true, id: `simulado-${Date.now()}` };

  try {
    const r = await fetchFn(RESEND_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: config.remitente ?? REMITENTE, to: [].concat(datos.para), subject: datos.asunto, html: datos.html })
    });
    const cuerpo = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, error: cuerpo.message ?? `Resend respondió ${r.status}.` };
    return { ok: true, simulado: false, id: cuerpo.id };
  } catch {
    return { ok: false, error: 'No se pudo conectar con el servicio de correo.' };
  }
};

export const enviarNotificacion = (plantilla, para, variables, opciones) => {
  const generar = PLANTILLAS[plantilla];
  if (!generar) return Promise.resolve({ ok: false, error: `Plantilla desconocida: ${plantilla}` });
  const { asunto, html } = generar(variables ?? {});
  return enviarCorreo({ para, asunto, html }, opciones);
};
