import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { load } from 'js-yaml';
import ApiDocs from '../ApiDocs';
import textoSpec from '../../../docs/openapi.yaml?raw';
import { listarOperaciones, resolver } from '../../utils/openapi';
import { renderConRouter } from '../../test/helpers';

const spec = load(textoSpec);

const referencias = (nodo) => {
  if (!nodo || typeof nodo !== 'object') return [];
  if (typeof nodo.$ref === 'string') return [nodo];
  return Object.values(nodo).flatMap(referencias);
};

describe('Especificación OpenAPI', () => {
  it('A1. Es OpenAPI 3.0.3, declara bearerAuth y todas sus referencias existen.', () => {
    expect(spec.openapi).toBe('3.0.3');
    expect(spec.components.securitySchemes.bearerAuth.bearerFormat).toBe('JWT');
    referencias(spec).forEach((ref) => expect(resolver(spec, ref)).withContext(ref.$ref).toBeDefined());
  });

  it('A2. Documenta los recursos, la RPC, el bucket cvs y las Edge Functions.', () => {
    const ids = listarOperaciones(spec).map((o) => o.id);
    [
      'get /rest/v1/solicitudes', 'post /rest/v1/solicitudes', 'patch /rest/v1/solicitudes',
      'get /rest/v1/candidatos', 'post /rest/v1/evaluaciones', 'get /rest/v1/log_auditoria',
      'post /rest/v1/rpc/postular_a_oferta', 'post /storage/v1/object/cvs/postulaciones/{archivo}',
      'post /functions/v1/asistente-candidatos', 'post /functions/v1/admin-usuarios'
    ].forEach((id) => expect(ids).toContain(id));
  });

  it('A3. Cada operación tiene identificador único, etiqueta declarada y respuestas; cubre los códigos pedidos.', () => {
    const operaciones = listarOperaciones(spec);
    const declaradas = spec.tags.map((t) => t.name);
    expect(new Set(operaciones.map((o) => o.operationId)).size).toBe(operaciones.length);
    operaciones.forEach((o) => {
      o.tags.forEach((tag) => expect(declaradas).toContain(tag));
      expect(Object.keys(o.responses).length).withContext(o.id).toBeGreaterThan(0);
    });
    const codigos = new Set(operaciones.flatMap((o) => Object.keys(o.responses)));
    ['200', '201', '400', '401', '403', '503'].forEach((c) => expect(codigos).toContain(c));
  });
});

describe('ApiDocs', () => {
  afterEach(cleanup);

  it('A4. Agrupa los endpoints y permite descargar el YAML.', () => {
    renderConRouter(<ApiDocs />, { ruta: '/api-docs' });

    expect(screen.getByText(/OpenAPI 3\.0\.3/)).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Asistente IA' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Descargar openapi.yaml' }).getAttribute('download')).toBe('openapi.yaml');
  });

  it('A5. Al abrir un endpoint muestra seguridad, campos, ejemplos y códigos.', async () => {
    const user = userEvent.setup();
    renderConRouter(<ApiDocs />);
    const boton = screen.getByRole('button', { name: /\/rest\/v1\/rpc\/postular_a_oferta/ });

    await user.click(boton);

    expect(boton.getAttribute('aria-expanded')).toBe('true');
    const detalle = boton.closest('li').textContent;
    ['Seguridad: apiKey', 'p_cv_ruta', 'Andrea Muñoz Soto', '200', '400', 'P0001', '401']
      .forEach((texto) => expect(detalle).toContain(texto));
  });

  it('A6. Muestra parámetros, varios ejemplos y los roles de una operación interna.', async () => {
    const user = userEvent.setup();
    renderConRouter(<ApiDocs />);
    const seccion = screen.getByRole('region', { name: 'Solicitudes' });

    await user.click(within(seccion).getByRole('button', { name: /PATCH/ }));

    expect(within(seccion).getByRole('table', { name: 'Parámetros' }).textContent).toContain('Prefer');
    ['Publicar en el portal', 'Retirar del portal', 'Roles: admin, reclutador', 'apiKey + bearerAuth', '403']
      .forEach((texto) => expect(seccion.textContent).toContain(texto));
  });

  it('A7. El buscador filtra los endpoints e informa cuando no hay coincidencias.', async () => {
    const user = userEvent.setup();
    renderConRouter(<ApiDocs />);
    const campo = screen.getByLabelText('Buscar endpoint');

    await user.type(campo, 'asistente-candidatos');
    expect(screen.getAllByRole('button', { expanded: false }).length).toBe(1);
    expect(screen.queryByRole('region', { name: 'Esquemas' })).toBeNull();

    await user.clear(campo);
    await user.type(campo, 'zzzz');
    expect(screen.getByRole('status').textContent).toContain('Ningún endpoint coincide');
  });
});
