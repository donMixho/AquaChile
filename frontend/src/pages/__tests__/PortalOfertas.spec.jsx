import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PortalOfertas from '../PortalOfertas';
import { renderConRouter } from '../../test/helpers';
import { supabase } from '../../services/supabaseClient';

const filas = [
  {
    id: 1, titulo: 'Turno noche planta', cargo: 'Operario', familia_cargo: 'Operaciones', vacantes: 3,
    estado: 'Abierta', publicada: true, publicada_en: '2026-11-20T12:00:00Z', ubicacion: 'Puerto Montt',
    modalidad: 'Presencial', descripcion: 'Trabajo en planta', funciones: 'Operar líneas\n- Limpiar',
    requisitos: 'Enseñanza media', beneficios: 'Casino', sueldo_min: 600000, sueldo_max: 750000
  },
  { id: 2, titulo: 'Analista remoto', cargo: 'Analista', familia_cargo: 'Ingeniería', vacantes: 1, estado: 'Abierta', modalidad: 'Remota' }
];

const simular = ({ data = filas, error = null } = {}) => {
  const order = jasmine.createSpy('order').and.resolveTo({ data, error });
  const neq = jasmine.createSpy('neq').and.returnValue({ order });
  const eq = jasmine.createSpy('eq').and.returnValue({ neq });
  spyOn(supabase, 'from').and.returnValue({ select: () => ({ eq }) });
  return { eq, neq };
};

const titulos = () => screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent);

describe('PortalOfertas', () => {
  afterEach(cleanup);

  it('P1. Lista sin sesión solo las ofertas publicadas y no cerradas.', async () => {
    const { eq, neq } = simular();
    renderConRouter(<PortalOfertas />, { ruta: '/ofertas' });

    await screen.findByText('Turno noche planta');
    expect(titulos()).toEqual(['Turno noche planta', 'Analista remoto']);
    expect(eq).toHaveBeenCalledWith('publicada', true);
    expect(neq).toHaveBeenCalledWith('estado', 'Cerrada');
  });

  it('P2. Busca por texto sin distinguir tildes y filtra por categoría y modalidad.', async () => {
    simular();
    const user = userEvent.setup();
    renderConRouter(<PortalOfertas />);
    await screen.findByText('Turno noche planta');

    await user.type(screen.getByLabelText('Buscar ofertas'), 'ensenanza');
    expect(titulos()).toEqual(['Turno noche planta']);

    await user.clear(screen.getByLabelText('Buscar ofertas'));
    await user.selectOptions(screen.getByLabelText('Categoría'), 'Ingeniería');
    expect(titulos()).toEqual(['Analista remoto']);

    await user.selectOptions(screen.getByLabelText('Modalidad'), 'Presencial');
    expect(screen.getByRole('status').textContent).toContain('Ninguna oferta coincide');
  });

  it('P3. El detalle muestra todos los campos, enlaza a postular y se cierra con Escape.', async () => {
    simular();
    const user = userEvent.setup();
    renderConRouter(<PortalOfertas />);

    await user.click(await screen.findByRole('button', { name: 'Ver detalle de Turno noche planta' }));
    const dialogo = screen.getByRole('dialog');
    ['Operario', 'Operaciones', 'Puerto Montt', 'Presencial', 'Fecha de publicación', 'Cupos', 'Trabajo en planta',
      'Operar líneas', 'Limpiar', 'Enseñanza media', 'Casino', '$600.000 - $750.000 CLP']
      .forEach((texto) => expect(dialogo.textContent).toContain(texto));
    expect(within(dialogo).getByRole('link', { name: 'Postular a este cargo' }).getAttribute('href')).toBe('/ofertas/1/postular');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('P4. Informa cuando no hay ofertas publicadas.', async () => {
    simular({ data: [] });
    renderConRouter(<PortalOfertas />);

    expect((await screen.findByRole('status')).textContent).toContain('no hay ofertas publicadas');
  });

  it('P5. Si falta la migración, el error dice qué archivo ejecutar.', async () => {
    simular({ data: null, error: { code: 'PGRST204', message: "Could not find the 'publicada' column" } });
    renderConRouter(<PortalOfertas />);

    expect((await screen.findByRole('alert')).textContent).toContain('migracion_portal_ofertas.sql');
  });
});
