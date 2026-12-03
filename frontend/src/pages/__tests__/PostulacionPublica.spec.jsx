import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import PostulacionPublica from '../PostulacionPublica';
import { esperar, renderConRouter } from '../../test/helpers';
import { supabase } from '../../services/supabaseClient';

const oferta = { id: 4, titulo: 'Turno noche', cargo: 'Operario', familia_cargo: 'Operaciones', estado: 'Abierta', publicada: true };

const simularOferta = (data) =>
  spyOn(supabase, 'from').and.returnValue({
    select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data, error: null }) }) })
  });

const simularEnvio = ({ errorSubida = null, errorRpc = null } = {}) => {
  const upload = jasmine.createSpy('upload').and.resolveTo({ error: errorSubida });
  spyOn(supabase.storage, 'from').and.returnValue({ upload });
  const rpc = spyOn(supabase, 'rpc').and.callFake((nombre) =>
    Promise.resolve(nombre === 'postular_a_oferta'
      ? { data: errorRpc ? null : { id: '31', token: 'abc' }, error: errorRpc }
      : { data: null, error: null })
  );
  const fetch = spyOn(window, 'fetch').and.callFake(() =>
    Promise.resolve(new Response(JSON.stringify({ success: true, folderUrl: 'https://drive.google.com/drive/folders/x' })))
  );
  return { upload, rpc, fetch };
};

const montar = () =>
  renderConRouter(
    <Routes><Route path="/ofertas/:id/postular" element={<PostulacionPublica />} /></Routes>,
    { ruta: '/ofertas/4/postular' }
  );

const cv = (nombre = 'cv.pdf', type = 'application/pdf') => new File(['contenido'], nombre, { type });
const campoCv = () => screen.getByLabelText(/Currículum/);

const completar = async (user) => {
  await user.type(await screen.findByLabelText('Nombre completo *'), 'Andrea Soto');
  await user.type(screen.getByLabelText('RUT *'), '123456785');
  await user.type(screen.getByLabelText('Correo electrónico *'), 'andrea@correo.cl');
  await user.type(screen.getByLabelText('Teléfono *'), '995559205');
  await user.upload(campoCv(), cv());
};

const enviar = (user) => user.click(screen.getByRole('button', { name: 'Enviar postulación' }));
const alertas = () => screen.queryAllByRole('alert').map((a) => a.textContent).join(' | ');

describe('PostulacionPublica', () => {
  afterEach(cleanup);

  it('P6. Con el formulario vacío marca todos los campos obligatorios y no envía nada.', async () => {
    simularOferta(oferta);
    const { upload, rpc } = simularEnvio();
    const user = userEvent.setup();
    montar();
    await screen.findByLabelText('RUT *');

    await enviar(user);

    expect(screen.getAllByRole('alert').length).toBe(5);
    expect(screen.getByLabelText('RUT *').getAttribute('aria-invalid')).toBe('true');
    expect(upload).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('P7. Rechaza un RUT con dígito verificador incorrecto.', async () => {
    simularOferta(oferta);
    simularEnvio();
    const user = userEvent.setup();
    montar();

    await user.type(await screen.findByLabelText('RUT *'), '123456789');
    await enviar(user);

    expect(alertas()).toContain('El RUT no es válido');
  });

  it('P8. Rechaza un CV con formato no permitido o de más de 5 MB.', async () => {
    simularOferta(oferta);
    simularEnvio();
    const user = userEvent.setup({ applyAccept: false });
    montar();
    await screen.findByLabelText('RUT *');

    await user.upload(campoCv(), cv('foto.png', 'image/png'));
    expect(alertas()).toContain('Formato no permitido');

    // Un ejecutable renombrado a .pdf se rechaza por su tipo MIME real.
    await user.upload(campoCv(), cv('falso.pdf', 'application/x-msdownload'));
    expect(alertas()).toContain('Formato no permitido');

    await user.upload(campoCv(), cv('cv.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'));
    expect(alertas()).toContain('Formato no permitido');

    const pesado = cv('grande.pdf');
    Object.defineProperty(pesado, 'size', { value: 5 * 1024 * 1024 + 1 });
    await user.upload(campoCv(), pesado);
    expect(alertas()).toContain('supera el máximo de 5 MB');

    await enviar(user);
    expect(alertas()).toContain('supera el máximo de 5 MB');
  });

  it('P9. Sube el CV, registra la postulación vinculada a la oferta y guarda la carpeta Drive.', async () => {
    simularOferta(oferta);
    const { upload, rpc, fetch } = simularEnvio();
    const user = userEvent.setup();
    montar();
    await completar(user);

    await enviar(user);

    expect((await screen.findByRole('status')).textContent).toContain('Postulación enviada');
    const ruta = upload.calls.mostRecent().args[0];
    expect(ruta).toMatch(/^postulaciones\/[0-9a-f]{32}\.pdf$/);
    expect(rpc).toHaveBeenCalledWith('postular_a_oferta', jasmine.objectContaining({
      p_solicitud_id: 4, p_nombre: 'Andrea Soto', p_rut: '12.345.678-5',
      p_email: 'andrea@correo.cl', p_telefono: '9 9555 9205', p_cv_ruta: ruta
    }));
    await esperar(() => rpc.calls.count() === 2);
    expect(JSON.parse(fetch.calls.mostRecent().args[1].body).nombreCarpeta).toBe('12.345.678-5 - Andrea Soto_31');
    expect(rpc.calls.mostRecent().args).toEqual(['vincular_carpeta_postulacion', {
      p_id: '31', p_token: 'abc', p_url: 'https://drive.google.com/drive/folders/x'
    }]);
  });

  it('P10. Muestra el motivo que entrega la base (RUT ya postulado).', async () => {
    simularOferta(oferta);
    simularEnvio({ errorRpc: { code: 'P0001', message: 'Ya existe una postulación registrada con este RUT.' } });
    const user = userEvent.setup();
    montar();
    await completar(user);

    await enviar(user);

    expect((await screen.findByRole('alert')).textContent).toContain('Ya existe una postulación');
  });

  it('P11. Si el CV no se puede subir, no registra al postulante.', async () => {
    simularOferta(oferta);
    const { rpc } = simularEnvio({ errorSubida: { message: 'bucket' } });
    const user = userEvent.setup();
    montar();
    await completar(user);

    await enviar(user);

    expect((await screen.findByRole('alert')).textContent).toContain('No se pudo subir el currículum');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('P12. Una oferta no publicada no admite postulaciones.', async () => {
    simularOferta({ ...oferta, publicada: false });
    montar();

    expect((await screen.findByRole('status')).textContent).toContain('ya no está disponible');
    expect(screen.queryByRole('button', { name: 'Enviar postulación' })).toBeNull();
  });
});
