import { supabase } from '../supabaseClient';
import { supabase as supabaseReexportado } from '../supabase.jsx';
import * as googleDrive from '../google_drive.jsx';
import * as driveService from '../driveService';
import { agendarEntrevista, construirEvento, validarEvento } from '../google_calendar.jsx';
import { enviarCorreo, enviarNotificacion, RESEND_URL, validarCorreo } from '../resend.jsx';
import { CLAVE_LOCAL, enviarMensaje, limpiarMensajesLocales, marcarLeido, obtenerMensajes, validarMensaje } from '../mensajesService';
import { consultarAsistente, MENSAJES } from '../llm.jsx';
import { validarPostulacion } from '../../utils/validacionPostulacion';

// Constructor encadenable que imita la API de consultas de supabase-js.
const consulta = (resultado) => {
  const b = {};
  ['select', 'insert', 'update', 'eq', 'in', 'order'].forEach((m) => {
    b[m] = jasmine.createSpy(m).and.returnValue(b);
  });
  b.single = () => Promise.resolve(resultado);
  b.then = (ok, mal) => Promise.resolve(resultado).then(ok, mal);
  return b;
};

const respuesta = (status, cuerpo) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(cuerpo) });

describe('Arquitectura de servicios: re-exportaciones', () => {
  it('supabase.jsx y google_drive.jsx exponen los mismos módulos base.', () => {
    expect(supabaseReexportado).toBe(supabase);
    Object.keys(driveService).forEach((clave) => expect(googleDrive[clave]).toBe(driveService[clave]));
  });
});

describe('google_calendar.jsx', () => {
  const datos = { fecha_hora: '2026-12-10T15:00:00Z', correo_candidato: ' Ana@Correo.cl ' };

  it('valida fecha y correo antes de agendar.', async () => {
    expect(validarEvento({ fecha_hora: 'x', correo_candidato: 'a@b.cl' })).toMatch(/fecha/);
    expect(validarEvento({ fecha_hora: datos.fecha_hora, correo_candidato: 'malo' })).toMatch(/correo/);
    expect((await agendarEntrevista({}, { config: {} })).ok).toBeFalse();
  });

  it('construye un evento de 45 minutos con Meet y el invitado normalizado.', () => {
    const e = construirEvento(datos);
    expect(e.invitados).toEqual(['ana@correo.cl']);
    expect(new Date(e.fin) - new Date(e.inicio)).toBe(45 * 60000);
    expect(e.conMeet).toBeTrue();
  });

  it('sin webhook responde en modo respaldo con enlace prellenado y sin red.', async () => {
    const fetchFn = jasmine.createSpy('fetch');
    const r = await agendarEntrevista(datos, { config: { webhookUrl: '' }, fetchFn });
    expect(r.ok).toBeTrue();
    expect(r.modo).toBe('respaldo');
    expect(r.enlace).toContain('calendar.google.com');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('con webhook envía el evento y devuelve el enlace de Meet.', async () => {
    const fetchFn = jasmine.createSpy('fetch').and.returnValue(respuesta(200, { htmlLink: 'https://cal/e', meetUrl: 'https://meet/x' }));
    const r = await agendarEntrevista(datos, { config: { webhookUrl: 'https://hook' }, fetchFn });
    expect(r).toEqual(jasmine.objectContaining({ ok: true, modo: 'webhook', enlace: 'https://cal/e', meetUrl: 'https://meet/x' }));
    expect(JSON.parse(fetchFn.calls.argsFor(0)[1].body).accion).toBe('agendar_entrevista');
  });

  it('si el webhook falla vuelve al respaldo sin lanzar.', async () => {
    const fetchFn = jasmine.createSpy('fetch').and.returnValue(Promise.reject(new Error('red')));
    const r = await agendarEntrevista(datos, { config: { webhookUrl: 'https://hook' }, fetchFn });
    expect(r.modo).toBe('respaldo');
    expect(r.aviso).toBeDefined();
  });
});

describe('resend.jsx', () => {
  const correo = { para: 'ana@correo.cl', asunto: 'Hola', html: '<p>x</p>' };

  it('valida destinatario, asunto y contenido.', () => {
    expect(validarCorreo({ ...correo, para: 'malo' })).toMatch(/Destinatario/);
    expect(validarCorreo({ ...correo, asunto: ' ' })).toMatch(/asunto/);
    expect(validarCorreo({ ...correo, html: '' })).toMatch(/contenido/);
    expect(validarCorreo(correo)).toBeNull();
  });

  it('sin API key devuelve respuesta simulada sin llamar a la red.', async () => {
    const fetchFn = jasmine.createSpy('fetch');
    const r = await enviarCorreo(correo, { config: { apiKey: '' }, fetchFn });
    expect(r.ok).toBeTrue();
    expect(r.simulado).toBeTrue();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('con API key llama a Resend con Bearer y devuelve el id.', async () => {
    const fetchFn = jasmine.createSpy('fetch').and.returnValue(respuesta(200, { id: 'abc' }));
    const r = await enviarCorreo(correo, { config: { apiKey: 're_123', remitente: 'x@y.cl' }, fetchFn });
    expect(r).toEqual({ ok: true, simulado: false, id: 'abc' });
    const [url, opciones] = fetchFn.calls.argsFor(0);
    expect(url).toBe(RESEND_URL);
    expect(opciones.headers.Authorization).toBe('Bearer re_123');
    expect(JSON.parse(opciones.body).to).toEqual(['ana@correo.cl']);
  });

  it('traduce errores HTTP y de red sin lanzar.', async () => {
    const fetchFn = jasmine.createSpy('fetch').and.returnValue(respuesta(422, { message: 'Dominio no verificado' }));
    expect(await enviarCorreo(correo, { config: { apiKey: 'k' }, fetchFn })).toEqual({ ok: false, error: 'Dominio no verificado' });
    fetchFn.and.returnValue(Promise.reject(new Error('red')));
    expect((await enviarCorreo(correo, { config: { apiKey: 'k' }, fetchFn })).ok).toBeFalse();
  });

  it('las plantillas escapan HTML y rechazan nombres desconocidos.', async () => {
    const fetchFn = jasmine.createSpy('fetch').and.returnValue(respuesta(200, { id: '1' }));
    await enviarNotificacion('postulacion_recibida', 'ana@correo.cl', { nombre: '<b>Ana</b>', cargo: 'Operario' }, { config: { apiKey: 'k' }, fetchFn });
    expect(JSON.parse(fetchFn.calls.argsFor(0)[1].body).html).toContain('&lt;b&gt;Ana');
    expect((await enviarNotificacion('inexistente', 'a@b.cl')).ok).toBeFalse();
  });
});

describe('mensajesService', () => {
  beforeEach(() => limpiarMensajesLocales());
  afterEach(() => limpiarMensajesLocales());

  it('valida destinatario, asunto y contenido.', async () => {
    expect(validarMensaje({ destinatario_rol: 'otro', asunto: 'a', contenido: 'b' })).toMatch(/destinatario/);
    expect(validarMensaje({ destinatario_rol: 'todos', asunto: '', contenido: 'b' })).toMatch(/asunto/);
    expect(validarMensaje({ destinatario_rol: 'todos', asunto: 'a', contenido: 'x'.repeat(2001) })).toMatch(/2000/);
    expect((await enviarMensaje({ destinatario_rol: 'todos' })).ok).toBeFalse();
  });

  it('inserta en Supabase cuando la tabla existe.', async () => {
    const b = consulta({ data: { id: 'u1', asunto: 'Hola' }, error: null });
    spyOn(supabase, 'from').and.returnValue(b);
    const r = await enviarMensaje({ destinatario_rol: 'reclutador', asunto: ' Hola ', contenido: 'Tarea' }, { correo: 'admin@aquachile.cl', rol: 'admin' });
    expect(r.origen).toBe('supabase');
    expect(supabase.from).toHaveBeenCalledWith('mensajes_internos');
    expect(b.insert.calls.argsFor(0)[0]).toEqual(jasmine.objectContaining({ asunto: 'Hola', leido: false, destinatario_rol: 'reclutador' }));
  });

  it('si la tabla no existe guarda en localStorage y lo lee por rol (incluye "todos").', async () => {
    spyOn(supabase, 'from').and.returnValue(consulta({ data: null, error: { code: '42P01', message: 'relation does not exist' } }));
    await enviarMensaje({ destinatario_rol: 'operaciones', asunto: 'A', contenido: 'para ops' });
    await enviarMensaje({ destinatario_rol: 'todos', asunto: 'B', contenido: 'para todos' });
    expect(JSON.parse(localStorage.getItem(CLAVE_LOCAL)).length).toBe(2);

    expect((await obtenerMensajes('operaciones')).map((m) => m.asunto).sort()).toEqual(['A', 'B']);
    expect((await obtenerMensajes('reclutador')).map((m) => m.asunto)).toEqual(['B']);
  });

  it('nunca falla aunque supabase.from lance.', async () => {
    spyOn(supabase, 'from').and.throwError('sin red');
    expect((await enviarMensaje({ destinatario_rol: 'todos', asunto: 'A', contenido: 'B' })).origen).toBe('local');
    expect((await obtenerMensajes('reclutador')).length).toBe(1);
  });

  it('marca como leído en local y en Supabase.', async () => {
    spyOn(supabase, 'from').and.throwError('sin red');
    const { mensaje } = await enviarMensaje({ destinatario_rol: 'todos', asunto: 'A', contenido: 'B' });
    expect((await marcarLeido(mensaje.id)).ok).toBeTrue();
    expect((await obtenerMensajes('todos'))[0].leido).toBeTrue();

    const b = consulta({ error: null });
    supabase.from.and.returnValue(b);
    expect(await marcarLeido('uuid-1')).toEqual({ ok: true, origen: 'supabase' });
    expect(b.update).toHaveBeenCalledWith({ leido: true });
    expect(b.eq).toHaveBeenCalledWith('id', 'uuid-1');
  });
});

describe('Validaciones backend / Edge Functions', () => {
  it('asistente-candidatos: 503 se traduce a "sin configurar" y no hay llamada con consulta vacía.', async () => {
    const invocar = spyOn(supabase.functions, 'invoke').and.resolveTo({
      data: null,
      error: { message: 'non-2xx', context: { status: 503, json: () => Promise.resolve({}) } }
    });
    expect(await consultarAsistente('hola')).toEqual({ ok: false, texto: MENSAJES.sinConfigurar });
    invocar.calls.reset();
    await consultarAsistente('   ');
    expect(invocar).not.toHaveBeenCalled();
  });

  it('asistente-candidatos: limita el historial enviado a la función.', async () => {
    const invocar = spyOn(supabase.functions, 'invoke').and.resolveTo({ data: { respuesta: 'ok' }, error: null });
    const historial = Array.from({ length: 20 }, (_, i) => ({ rol: 'usuario', texto: `m${i}` }));
    await consultarAsistente('hola', historial);
    expect(invocar.calls.argsFor(0)[1].body.historial.length).toBeLessThanOrEqual(8);
  });

  it('postulación pública: rechaza RUT con dígito verificador inválido (Módulo 11).', () => {
    const errores = validarPostulacion({ nombre: 'Ana Pérez', rut: '12.345.678-0', email: 'ana@correo.cl', telefono: '+56912345678' }, null);
    expect(JSON.stringify(errores)).toMatch(/rut/i);
  });
});
