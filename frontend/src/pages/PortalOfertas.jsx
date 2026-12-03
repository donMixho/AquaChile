import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Alerta from '../components/Alerta';
import CabeceraPublica from '../components/CabeceraPublica';
import { obtenerOfertasPublicadas } from '../services/solicitudesService';
import { MODALIDADES, aOferta } from '../utils/oferta';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqua-orange';
const claseCampo = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900';
const claseEtiqueta = 'mb-1 block text-sm font-bold text-aqua-dark';

const sinTildes = (texto) => String(texto).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const textoBuscable = (o) =>
  sinTildes([o.titulo, o.cargo, o.categoria, o.ubicacion, o.descripcion, ...o.funciones, ...o.requisitos].join(' '));

const Dato = ({ etiqueta, children }) => (
  <div>
    <dt className="text-xs font-bold uppercase tracking-wider text-gray-600">{etiqueta}</dt>
    <dd className="m-0 mt-0.5 text-sm text-gray-900">{children}</dd>
  </div>
);

const Seccion = ({ titulo, items }) => (
  <section>
    <h3 className="mb-1 mt-0 text-sm font-bold text-aqua-dark">{titulo}</h3>
    {items.length === 0 ? (
      <p className="m-0 text-sm text-gray-700">Sin información.</p>
    ) : (
      <ul className="m-0 list-disc pl-5 text-sm text-gray-900">
        {items.map((item, i) => <li key={i}>{item}</li>)}
      </ul>
    )}
  </section>
);

const DetalleOferta = ({ oferta, onCerrar }) => {
  const cerrar = useRef(null);

  useEffect(() => {
    cerrar.current?.focus();
    const alPulsar = (e) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, [onCerrar]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-aqua-dark/70 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-oferta"
        className="flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
      >
        <header className="flex items-start justify-between gap-3 bg-aqua-dark px-6 py-4 text-white">
          <h2 id="titulo-oferta" className="m-0 text-xl font-extrabold">{oferta.titulo}</h2>
          <button
            ref={cerrar}
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar detalle"
            className={`cursor-pointer rounded-lg border-none bg-transparent px-2 text-xl text-white hover:bg-white/10 ${foco}`}
          >
            ✕
          </button>
        </header>

        <div className="flex flex-col gap-4 overflow-y-auto px-6 py-4">
          <dl className="m-0 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Dato etiqueta="Cargo">{oferta.cargo}</Dato>
            <Dato etiqueta="Categoría">{oferta.categoria}</Dato>
            <Dato etiqueta="Ubicación">{oferta.ubicacion}</Dato>
            <Dato etiqueta="Modalidad">{oferta.modalidad}</Dato>
            <Dato etiqueta="Fecha de publicación">{oferta.fecha}</Dato>
            <Dato etiqueta="Cupos">{oferta.cupos}</Dato>
            <Dato etiqueta="Rango salarial">{oferta.sueldo}</Dato>
          </dl>
          <section>
            <h3 className="mb-1 mt-0 text-sm font-bold text-aqua-dark">Descripción</h3>
            <p className="m-0 whitespace-pre-line text-sm text-gray-900">{oferta.descripcion}</p>
          </section>
          <Seccion titulo="Funciones principales" items={oferta.funciones} />
          <Seccion titulo="Requisitos" items={oferta.requisitos} />
          <Seccion titulo="Beneficios" items={oferta.beneficios} />
        </div>

        <footer className="border-t border-gray-200 px-6 py-4">
          <Link
            to={`/ofertas/${oferta.id}/postular`}
            className={`block rounded-lg bg-aqua-orange px-5 py-3 text-center text-base font-extrabold text-white no-underline hover:opacity-90 ${foco}`}
          >
            Postular a este cargo
          </Link>
        </footer>
      </div>
    </div>
  );
};

const PortalOfertas = () => {
  const [ofertas, setOfertas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [categoria, setCategoria] = useState('');
  const [modalidad, setModalidad] = useState('');
  const [seleccionada, setSeleccionada] = useState(null);

  useEffect(() => {
    let activo = true;
    obtenerOfertasPublicadas()
      .then((filas) => activo && setOfertas(filas.map(aOferta)))
      .catch((e) => activo && setError(e.message))
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, []);

  const categorias = useMemo(() => [...new Set(ofertas.map((o) => o.categoria))].sort(), [ofertas]);
  const termino = sinTildes(busqueda.trim());
  const visibles = ofertas.filter(
    (o) =>
      (!categoria || o.categoria === categoria) &&
      (!modalidad || o.modalidad === modalidad) &&
      (!termino || textoBuscable(o).includes(termino))
  );

  return (
    <div className="min-h-screen bg-aqua-light">
      <CabeceraPublica />
      <main className="mx-auto max-w-5xl px-4 py-6">
        <h1 className="m-0 text-3xl font-extrabold text-aqua-dark">Ofertas laborales disponibles</h1>
        <p className="mt-1 text-sm text-gray-700">Encuentra tu próximo desafío en AquaChile. No necesitas crear una cuenta.</p>

        <div role="search" className="my-5 grid gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-3">
          <div>
            <label htmlFor="buscar-oferta" className={claseEtiqueta}>Buscar ofertas</label>
            <input
              id="buscar-oferta"
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Cargo, ciudad, palabra clave..."
              className={claseCampo}
            />
          </div>
          <div>
            <label htmlFor="filtro-categoria" className={claseEtiqueta}>Categoría</label>
            <select id="filtro-categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)} className={claseCampo}>
              <option value="">Todas</option>
              {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="filtro-modalidad" className={claseEtiqueta}>Modalidad</label>
            <select id="filtro-modalidad" value={modalidad} onChange={(e) => setModalidad(e.target.value)} className={claseCampo}>
              <option value="">Todas</option>
              {MODALIDADES.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>

        {cargando ? (
          <p className="text-gray-700">Cargando ofertas...</p>
        ) : error ? (
          <Alerta>{error}</Alerta>
        ) : visibles.length === 0 ? (
          <p role="status" className="text-gray-700">
            {ofertas.length === 0 ? 'Por ahora no hay ofertas publicadas.' : 'Ninguna oferta coincide con tu búsqueda.'}
          </p>
        ) : (
          <ul aria-label="Ofertas" className="m-0 grid list-none gap-4 p-0 md:grid-cols-2">
            {visibles.map((o) => (
              <li key={o.id} className="flex flex-col gap-2 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <h2 className="m-0 text-lg font-bold text-aqua-dark">{o.titulo}</h2>
                <p className="m-0 text-sm text-gray-700">{o.cargo} · {o.categoria}</p>
                <p className="m-0 text-sm text-gray-700">{o.ubicacion} · {o.modalidad} · Cupos: {o.cupos}</p>
                <p className="m-0 text-sm font-bold text-gray-900">{o.sueldo}</p>
                <p className="m-0 text-xs text-gray-600">Publicada: {o.fecha}</p>
                <button
                  type="button"
                  onClick={() => setSeleccionada(o)}
                  aria-label={`Ver detalle de ${o.titulo}`}
                  className={`mt-auto cursor-pointer self-start rounded-lg border-none bg-aqua-dark px-4 py-2 text-sm font-bold text-white hover:opacity-90 ${foco}`}
                >
                  Ver detalle
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>

      {seleccionada && <DetalleOferta oferta={seleccionada} onCerrar={() => setSeleccionada(null)} />}
    </div>
  );
};

export default PortalOfertas;
