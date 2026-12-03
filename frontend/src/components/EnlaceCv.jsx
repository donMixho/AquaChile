import { useEffect, useState } from 'react';
import { obtenerUrlCvPrivado } from '../services/candidatosService';

// Resuelve la URL del CV de un candidato (pública en `cv_url`, o firmada para `cv_ruta`) y se la
// entrega a `children(url)`. Sin CV muestra `sinCv`.
const EnlaceCv = ({ candidato, children, sinCv = null }) => {
  const publica = candidato?.cv_url;
  const ruta = candidato?.cv_ruta;
  const [firmada, setFirmada] = useState({ ruta: null, url: null });

  useEffect(() => {
    if (publica || !ruta) return undefined;
    let activo = true;
    obtenerUrlCvPrivado(ruta)
      .then((url) => activo && setFirmada({ ruta, url }))
      .catch(() => activo && setFirmada({ ruta, url: null }));
    return () => {
      activo = false;
    };
  }, [publica, ruta]);

  if (publica) return children(publica);
  if (!ruta) return sinCv;
  if (firmada.ruta !== ruta) return <span className="text-xs text-gray-600">Cargando CV...</span>;
  return firmada.url ? children(firmada.url) : <span className="text-xs text-red-700">CV no disponible</span>;
};

export default EnlaceCv;
