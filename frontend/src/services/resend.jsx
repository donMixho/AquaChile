// frontend/src/services/resend.jsx
import { supabase } from './supabase';

const WEBHOOK_URL = import.meta.env?.VITE_GOOGLE_DRIVE_WEBHOOK_URL || '';
const ENVIAR_CORREO_ACTIVO = String(import.meta.env?.VITE_ENVIAR_INFORME_CORREO) !== 'false';

/**
 * Envía correos transaccionales (carta de selección/descarte + informe PDF limpio de 2 páginas)
 * usando la Edge Function `resend-email` de Supabase con respaldo en Apps Script.
 */
export async function enviarCorreoCandidato(
  {
    destinatario,
    nombreCandidato = 'Candidato',
    cargo = 'Proceso de Selección AquaChile',
    estado = 'seleccionado', // 'seleccionado' | 'descartado' | 'citacion'
    asunto,
    mensajeHtml,
    pdfBase64 = null,
    nombreArchivoPdf = 'Informe_Evaluacion_AquaChile.pdf',
  } = {},
  { supabaseClient = supabase, fetchImpl = fetch } = {}
) {
  try {
    if (!ENVIAR_CORREO_ACTIVO) {
      return { ok: true, skipped: true, reason: 'VITE_ENVIAR_INFORME_CORREO está en false' };
    }

    if (!destinatario || !String(destinatario).includes('@')) {
      throw new Error('Se requiere un correo destinatario válido.');
    }

    const asuntoFinal =
      asunto ||
      (estado === 'seleccionado'
        ? `Resultado Proceso de Selección AquaChile - ${cargo}`
        : `Actualización de tu postulación en AquaChile - ${cargo}`);

    const payload = {
      to: destinatario.trim(),
      candidateName: nombreCandidato,
      role: cargo,
      status: estado,
      subject: asuntoFinal,
      html:
        mensajeHtml ||
        `<p>Hola <strong>${nombreCandidato}</strong>,</p><p>Adjuntamos el informe correspondiente a tu participación en el proceso para el cargo de <strong>${cargo}</strong> en AquaChile.</p>`,
      attachmentBase64: pdfBase64,
      attachmentFilename: nombreArchivoPdf,
    };

    // 1. Intentar envío por Edge Function de Supabase (Resend)
    if (supabaseClient?.functions?.invoke) {
      const { data, error } = await supabaseClient.functions.invoke('resend-email', {
        body: payload,
      });

      if (!error && data?.ok !== false) {
        return {
          ok: true,
          provider: 'resend-edge-function',
          data,
        };
      }
      console.warn('[resend.jsx] Edge Function no disponible, activando respaldo Apps Script:', error?.message);
    }

    // 2. Respaldo automático con Google Apps Script Webhook para garantizar entrega
    if (WEBHOOK_URL) {
      const response = await fetchImpl(WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          accion: 'enviar_correo_candidato',
          ...payload,
        }),
      });

      return {
        ok: response.ok,
        provider: 'google-apps-script-fallback',
      };
    }

    return {
      ok: true,
      provider: 'simulated-local',
      payload,
    };
  } catch (error) {
    console.error('[resend.jsx] Error enviando correo:', error.message);
    return {
      ok: false,
      error: error.message,
    };
  }
}

export default {
  enviarCorreoCandidato,
};

// --- API modular (validación + modo respaldo) ---
// Correos transaccionales vía Resend API. Sin clave en config retorna una respuesta simulada
// controlada (simulado: true) para no romper el flujo en demo. En producción conviene mover la clave
// a una Edge Function: toda variable VITE_ queda visible en el navegador.

export const RESEND_URL = 'https://api.resend.com/emails';
const REMITENTE = 'AquaChile Reclutamiento <onboarding@resend.dev>';
const emailValido = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email ?? '').trim());

const configPorDefecto = () => ({
  // Nunca leer la clave de Resend desde VITE_*: Vite la incrustaría en el bundle público. Envíos
  // reales deben ir por una Edge Function con la clave como secreto del servidor.
  apiKey: '',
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
