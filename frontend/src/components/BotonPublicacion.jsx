import { useState } from 'react';
import { cambiarPublicacion } from '../services/solicitudesService';

// Publica o despublica una solicitud en el portal y avisa con la fila que devuelve la base.
const BotonPublicacion = ({ solicitud, onCambio }) => {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const accion = solicitud.publicada ? 'Despublicar' : 'Publicar';

  const alternar = async () => {
    setError('');
    setGuardando(true);
    try {
      onCambio(await cambiarPublicacion(solicitud.id, !solicitud.publicada));
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        onClick={alternar}
        disabled={guardando}
        aria-label={`${accion} la oferta ${solicitud.titulo}`}
        className="cursor-pointer rounded-lg border border-aqua-dark bg-white px-3 py-1.5 text-xs font-bold text-aqua-dark hover:bg-aqua-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqua-orange disabled:cursor-wait disabled:opacity-60"
      >
        {guardando ? 'Guardando...' : accion}
      </button>
      {error && <span role="alert" className="max-w-56 text-xs font-bold text-red-700">{error}</span>}
    </span>
  );
};

export default BotonPublicacion;
