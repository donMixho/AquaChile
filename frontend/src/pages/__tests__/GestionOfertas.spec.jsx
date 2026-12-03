import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import NuevaSolicitud from '../NuevaSolicitud';
import Solicitudes from '../Solicitudes';
import Login from '../Login';
import EnlaceCv from '../../components/EnlaceCv';
import { AuthContext } from '../../context/AuthContext';
import { conRol, renderConRouter } from '../../test/helpers';
import { supabase } from '../../services/supabaseClient';
import { formatearSueldo } from '../../utils/oferta';

const fila = {
  id: 1, titulo: 'Turno noche', cargo: 'Operario', familia_cargo: 'Producción', vacantes: 3,
  estado: 'En proceso', publicada: false
};

const simularTabla = ({ errorUpdate = null } = {}) => {
  const update = jasmine.createSpy('update').and.callFake((cambios) => ({
    eq: () => ({ select: () => ({ single: () => Promise.resolve(
      errorUpdate ? { data: null, error: errorUpdate } : { data: { ...fila, ...cambios }, error: null }
    ) }) })
  }));
  spyOn(supabase, 'from').and.returnValue({
    select: () => ({
      order: () => Promise.resolve({ data: [fila], error: null }),
      eq: () => ({ maybeSingle: () => Promise.resolve({ data: fila, error: null }) })
    }),
    update
  });
  return update;
};

describe('Gestión de ofertas', () => {
  afterEach(cleanup);

  it('P13. El reclutador publica y despublica desde el listado.', async () => {
    const update = simularTabla();
    const user = userEvent.setup();
    renderConRouter(conRol(<Solicitudes />, 'reclutador'));

    await user.click(await screen.findByRole('button', { name: 'Publicar la oferta Turno noche' }));

    expect(update).toHaveBeenCalledWith({ publicada: true });
    await user.click(await screen.findByRole('button', { name: 'Despublicar la oferta Turno noche' }));
    expect(update).toHaveBeenCalledWith({ publicada: false });
  });

  it('P14. Operaciones consulta pero no publica ni edita.', async () => {
    simularTabla();
    renderConRouter(conRol(<Solicitudes />, 'operaciones'));
    await screen.findByText('No publicada');

    expect(screen.queryByRole('button', { name: /Publicar la oferta/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Editar la solicitud/ })).toBeNull();
  });

  it('P15. Un error al publicar se muestra junto al botón.', async () => {
    simularTabla({ errorUpdate: { message: 'RLS' } });
    const user = userEvent.setup();
    renderConRouter(conRol(<Solicitudes />, 'admin'));

    await user.click(await screen.findByRole('button', { name: 'Publicar la oferta Turno noche' }));

    expect((await screen.findByRole('alert')).textContent).toContain('No se pudo publicar la oferta: RLS');
  });

  it('P16. Editar carga la oferta, valida el sueldo y guarda los campos del portal.', async () => {
    const update = simularTabla();
    const user = userEvent.setup();
    renderConRouter(
      conRol(<Routes><Route path="/solicitudes/:id/editar" element={<NuevaSolicitud />} /></Routes>, 'reclutador'),
      { ruta: '/solicitudes/1/editar' }
    );
    expect((await screen.findByLabelText('Título')).value).toBe('Turno noche');
    expect(screen.getByLabelText('Familia de Cargo').value).toBe('Producción');

    await user.type(screen.getByLabelText('Ubicación'), 'Quellón');
    await user.selectOptions(screen.getByLabelText('Modalidad'), 'Híbrida');
    await user.type(screen.getByLabelText('Requisitos'), 'Licencia B');
    await user.type(screen.getByLabelText('Sueldo mínimo (CLP)'), '900000');
    await user.type(screen.getByLabelText('Sueldo máximo (CLP)'), '800000');
    await user.click(screen.getByLabelText('Publicar en el portal público de ofertas'));
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(screen.getByRole('alert').textContent).toContain('no puede superar al máximo');

    await user.clear(screen.getByLabelText('Sueldo máximo (CLP)'));
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect((await screen.findByRole('status')).textContent).toContain('actualizada');
    expect(update).toHaveBeenCalledWith(jasmine.objectContaining({
      estado: 'En proceso', ubicacion: 'Quellón', modalidad: 'Híbrida', requisitos: 'Licencia B',
      sueldo_min: 900000, sueldo_max: null, beneficios: null, publicada: true
    }));
  });

  it('P17. Login enlaza al portal público de ofertas.', () => {
    renderConRouter(
      <AuthContext.Provider value={{ user: null, loading: false, signIn: () => {} }}><Login /></AuthContext.Provider>,
      { ruta: '/login' }
    );

    expect(screen.getByRole('link', { name: 'Ver ofertas laborales disponibles' }).getAttribute('href')).toBe('/ofertas');
  });

  it('P18. Un CV privado se abre con enlace firmado del bucket cvs.', async () => {
    const createSignedUrl = jasmine.createSpy('createSignedUrl')
      .and.resolveTo({ data: { signedUrl: 'https://firmado.test/cv' }, error: null });
    const from = spyOn(supabase.storage, 'from').and.returnValue({ createSignedUrl });
    renderConRouter(
      <EnlaceCv candidato={{ cv_ruta: 'postulaciones/a.pdf' }}>{(url) => <a href={url}>Ver CV</a>}</EnlaceCv>
    );

    expect((await screen.findByRole('link', { name: 'Ver CV' })).getAttribute('href')).toBe('https://firmado.test/cv');
    expect(from).toHaveBeenCalledWith('cvs');
  });

  it('P19. Si no se puede firmar el CV, lo informa.', async () => {
    spyOn(supabase.storage, 'from').and.returnValue({
      createSignedUrl: () => Promise.resolve({ data: null, error: { message: 'x' } })
    });
    renderConRouter(<EnlaceCv candidato={{ cv_ruta: 'postulaciones/b.pdf' }}>{() => null}</EnlaceCv>);

    expect(await screen.findByText('CV no disponible')).toBeTruthy();
  });

  it('P20. El rango salarial cubre los casos sin mínimo o sin máximo.', () => {
    expect(formatearSueldo()).toBe('A convenir');
    expect(formatearSueldo(500000)).toBe('Desde $500.000 CLP');
    expect(formatearSueldo(null, 900000)).toBe('Hasta $900.000 CLP');
    expect(formatearSueldo(700000, 700000)).toBe('$700.000 CLP');
  });
});
