import { useEffect, useState } from 'react';
import { marcarLeido, obtenerMensajes } from '../services/mensajesService';

// Bloque compacto "Mensajes de Jefatura / Admin" para Reclutamiento y Operaciones.
const BandejaMensajes = ({ rol }) => {
  const [mensajes, setMensajes] = useState([]);

  useEffect(() => {
    let activo = true;
    obtenerMensajes(rol)
      .then((lista) => {
        if (activo) setMensajes(lista);
      })
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, [rol]);

  const pendientes = mensajes.filter((m) => !m.leido);
  if (pendientes.length === 0) return null;

  const leer = async (id) => {
    const r = await marcarLeido(id);
    if (r.ok) setMensajes((lista) => lista.map((m) => (m.id === id ? { ...m, leido: true } : m)));
  };

  return (
    <section aria-labelledby="t-mensajes-admin" className="flex flex-col gap-2 rounded-xl border border-aqua-blue/30 bg-aqua-light p-4">
      <h2 id="t-mensajes-admin" className="m-0 text-base font-bold text-aqua-dark">
        Mensajes de Jefatura / Admin ({pendientes.length})
      </h2>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {pendientes.slice(0, 5).map((m) => (
          <li key={m.id} className="flex items-start justify-between gap-3 rounded-lg bg-white px-3 py-2 text-sm">
            <div className="min-w-0">
              <div className="font-bold text-aqua-dark">{m.asunto}</div>
              <p className="m-0 whitespace-pre-line text-gray-700">{m.contenido}</p>
              <div className="text-xs text-gray-500">
                {m.remitente_correo} · {new Date(m.created_at).toLocaleString('es-CL')}
              </div>
            </div>
            <button
              type="button"
              onClick={() => leer(m.id)}
              className="shrink-0 rounded-md border border-gray-300 px-2 py-1 text-xs font-semibold text-aqua-dark hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-aqua-orange"
            >
              Marcar como leído
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default BandejaMensajes;
