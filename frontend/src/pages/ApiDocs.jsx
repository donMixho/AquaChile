import { useState } from 'react';
import { load } from 'js-yaml';
import CabeceraPublica from '../components/CabeceraPublica';
import textoSpec from '../../docs/openapi.yaml?raw';
import {
  camposDe, ejemplosDe, formatearEjemplo, listarOperaciones, nombreDeTipo, resolver, seguridadDe
} from '../utils/openapi';

const spec = load(textoSpec);
const operaciones = listarOperaciones(spec);

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqua-orange';
const COLORES = {
  get: 'bg-sky-800', post: 'bg-green-800', put: 'bg-amber-800', patch: 'bg-amber-800', delete: 'bg-red-800'
};

const Subtitulo = ({ children }) => <h4 className="mb-1 mt-3 text-sm font-bold text-aqua-dark">{children}</h4>;

const Ejemplos = ({ contenido }) =>
  ejemplosDe(contenido).map((ejemplo) => (
    <figure key={ejemplo.titulo} className="m-0 mt-2">
      <figcaption className="text-xs font-semibold text-gray-700">{ejemplo.titulo}</figcaption>
      <pre className="m-0 mt-1 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
        {formatearEjemplo(ejemplo.valor)}
      </pre>
    </figure>
  ));

const TablaCampos = ({ filas, titulo }) =>
  filas.length > 0 && (
    <div className="overflow-x-auto">
      <table aria-label={titulo} className="w-full min-w-[480px] border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-gray-300 text-gray-700">
            <th className="py-1 pr-3">Nombre</th>
            <th className="py-1 pr-3">Tipo</th>
            <th className="py-1">Detalle</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.nombre} className="border-b border-gray-100 align-top text-gray-900">
              <td className="py-1 pr-3 font-mono font-bold">{f.nombre}{f.requerido && ' *'}</td>
              <td className="py-1 pr-3">{f.tipo}</td>
              <td className="py-1">{f.detalle}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

const Detalle = ({ operacion }) => {
  const parametros = (operacion.parameters ?? []).map((p) => resolver(spec, p));
  const cuerpo = Object.entries(operacion.requestBody?.content ?? {});
  const [tipoCuerpo, contenidoCuerpo] = cuerpo[0] ?? [];

  return (
    <div className="border-t border-gray-200 px-4 py-3">
      {operacion.description && <p className="m-0 whitespace-pre-line text-sm text-gray-800">{operacion.description}</p>}
      <p className="mb-0 mt-2 text-xs text-gray-700">
        <strong>Servidor:</strong> {operacion.servidor} · <strong>Seguridad:</strong> {seguridadDe(spec, operacion)}
        {operacion['x-roles'] && <> · <strong>Roles:</strong> {operacion['x-roles'].join(', ')}</>}
      </p>

      {parametros.length > 0 && (
        <>
          <Subtitulo>Parámetros</Subtitulo>
          <TablaCampos
            titulo="Parámetros"
            filas={parametros.map((p) => ({
              nombre: p.name,
              tipo: `${p.in} · ${nombreDeTipo(p.schema)}`,
              requerido: p.required,
              detalle: [p.description, p.schema?.example && `Ej: ${p.schema.example}`].filter(Boolean).join(' ')
            }))}
          />
        </>
      )}

      {contenidoCuerpo && (
        <>
          <Subtitulo>Cuerpo de la petición ({cuerpo.map(([tipo]) => tipo).join(', ')})</Subtitulo>
          {tipoCuerpo === 'application/json' && (
            <TablaCampos titulo="Campos del cuerpo" filas={camposDe(spec, contenidoCuerpo.schema)} />
          )}
          <Ejemplos contenido={contenidoCuerpo} />
        </>
      )}

      <Subtitulo>Respuestas</Subtitulo>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {Object.entries(operacion.responses).map(([codigo, referencia]) => {
          const respuesta = resolver(spec, referencia);
          const contenido = respuesta.content?.['application/json'];
          return (
            <li key={codigo} className="text-sm text-gray-900">
              <span
                className={`mr-2 rounded px-2 py-0.5 text-xs font-bold text-white ${codigo < '300' ? 'bg-green-800' : 'bg-red-800'}`}
              >
                {codigo}
              </span>
              {respuesta.description}
              {contenido?.schema && <span className="text-xs text-gray-600"> → {nombreDeTipo(contenido.schema)}</span>}
              <Ejemplos contenido={contenido} />
            </li>
          );
        })}
      </ul>
    </div>
  );
};

const Operacion = ({ operacion }) => {
  const [abierta, setAbierta] = useState(false);
  return (
    <li className="overflow-hidden rounded-lg border border-gray-200 bg-white">
      <button
        type="button"
        aria-expanded={abierta}
        onClick={() => setAbierta(!abierta)}
        className={`flex w-full cursor-pointer flex-wrap items-center gap-3 border-none bg-transparent px-4 py-3 text-left hover:bg-aqua-light ${foco}`}
      >
        <span className={`w-16 rounded py-1 text-center text-xs font-extrabold text-white ${COLORES[operacion.metodo]}`}>
          {operacion.metodo.toUpperCase()}
        </span>
        <code className="break-all text-sm font-bold text-gray-900">{operacion.ruta}</code>
        <span className="text-sm text-gray-700">{operacion.summary}</span>
      </button>
      {abierta && <Detalle operacion={operacion} />}
    </li>
  );
};

const ApiDocs = () => {
  const [busqueda, setBusqueda] = useState('');
  const termino = busqueda.trim().toLowerCase();
  const visibles = operaciones.filter((o) =>
    `${o.metodo} ${o.ruta} ${o.summary} ${o.tags.join(' ')}`.toLowerCase().includes(termino)
  );

  return (
    <div className="min-h-screen bg-aqua-light">
      <CabeceraPublica />
      <main className="mx-auto max-w-5xl px-4 py-6">
        <h1 className="m-0 text-3xl font-extrabold text-aqua-dark">{spec.info.title}</h1>
        <p className="mb-0 mt-1 text-sm font-bold text-gray-700">
          OpenAPI {spec.openapi} · versión {spec.info.version}
        </p>
        <p className="whitespace-pre-line text-sm text-gray-800">{spec.info.description}</p>

        <div className="my-4 flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <label htmlFor="buscar-endpoint" className="mb-1 block text-sm font-bold text-aqua-dark">Buscar endpoint</label>
            <input
              id="buscar-endpoint"
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Ruta, método o tema..."
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            />
          </div>
          <a
            href={`data:application/yaml;charset=utf-8,${encodeURIComponent(textoSpec)}`}
            download="openapi.yaml"
            className={`rounded-lg bg-aqua-dark px-4 py-2.5 text-sm font-bold text-white no-underline hover:opacity-90 ${foco}`}
          >
            Descargar openapi.yaml
          </a>
        </div>

        {visibles.length === 0 && <p role="status" className="text-gray-700">Ningún endpoint coincide.</p>}

        {spec.tags.map((tag) => {
          const delTag = visibles.filter((o) => o.tags.includes(tag.name));
          if (delTag.length === 0) return null;
          return (
            <section key={tag.name} aria-label={tag.name} className="mt-6">
              <h2 className="m-0 text-xl font-bold text-aqua-dark">{tag.name}</h2>
              <p className="mb-3 mt-1 text-sm text-gray-700">{tag.description}</p>
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {delTag.map((o) => <Operacion key={o.id} operacion={o} />)}
              </ul>
            </section>
          );
        })}

        {!termino && (
          <section aria-label="Esquemas" className="mt-8">
            <h2 className="m-0 text-xl font-bold text-aqua-dark">Esquemas de datos</h2>
            <div className="mt-3 flex flex-col gap-2">
              {Object.entries(spec.components.schemas).map(([nombre, esquema]) => (
                <details key={nombre} className="rounded-lg border border-gray-200 bg-white px-4 py-2">
                  <summary className={`cursor-pointer text-sm font-bold text-gray-900 ${foco}`}>{nombre}</summary>
                  <TablaCampos titulo={`Esquema ${nombre}`} filas={camposDe(spec, esquema)} />
                </details>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

export default ApiDocs;
