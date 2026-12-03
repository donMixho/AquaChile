import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Alerta from '../components/Alerta';
import CabeceraPublica from '../components/CabeceraPublica';
import { obtenerSolicitudPorId } from '../services/solicitudesService';
import { postularAOferta } from '../services/postulacionService';
import { formatearNombre } from '../utils/nombre';
import { aOferta } from '../utils/oferta';
import { formatearRut } from '../utils/rut';
import { formatearTelefono } from '../utils/telefono';
import { validarCv, validarPostulacion } from '../utils/validacionPostulacion';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqua-orange';

const CAMPOS = [
  { clave: 'nombre', etiqueta: 'Nombre completo', tipo: 'text', autoComplete: 'name', formato: formatearNombre, ejemplo: 'Andrea Muñoz Soto' },
  { clave: 'rut', etiqueta: 'RUT', tipo: 'text', autoComplete: 'off', formato: formatearRut, ejemplo: '12.345.678-5' },
  { clave: 'email', etiqueta: 'Correo electrónico', tipo: 'email', autoComplete: 'email', formato: (v) => v.replace(/\s/g, ''), ejemplo: 'correo@ejemplo.cl' },
  { clave: 'telefono', etiqueta: 'Teléfono', tipo: 'tel', autoComplete: 'tel', formato: formatearTelefono, ejemplo: '9 1234 5678' }
];

const Campo = ({ id, etiqueta, error, children }) => (
  <div>
    <label htmlFor={id} className="mb-1 block text-sm font-bold text-aqua-dark">{etiqueta} *</label>
    {children}
    {error && <p id={`${id}-error`} role="alert" className="m-0 mt-1 text-xs font-bold text-red-700">{error}</p>}
  </div>
);

const accesibilidad = (id, error) => ({
  id,
  'aria-required': true,
  'aria-invalid': Boolean(error),
  'aria-describedby': error ? `${id}-error` : undefined
});

const claseCampo = (error) =>
  `w-full rounded-lg border bg-white px-3 py-2 text-sm text-gray-900 ${error ? 'border-red-700' : 'border-gray-300'}`;

const PostulacionPublica = () => {
  const { id } = useParams();
  const [oferta, setOferta] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [datos, setDatos] = useState({ nombre: '', rut: '', email: '', telefono: '' });
  const [archivo, setArchivo] = useState(null);
  const [errores, setErrores] = useState({});
  const [errorEnvio, setErrorEnvio] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviada, setEnviada] = useState(false);

  useEffect(() => {
    let activo = true;
    obtenerSolicitudPorId(id)
      .then((fila) => {
        if (activo && fila?.publicada && fila.estado !== 'Cerrada') setOferta(aOferta(fila));
      })
      .catch((e) => activo && setErrorCarga(e.message))
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, [id]);

  const cambiar = ({ clave, formato }) => (e) => {
    setDatos((actual) => ({ ...actual, [clave]: formato(e.target.value) }));
    setErrores((actual) => ({ ...actual, [clave]: undefined }));
  };

  const elegirCv = (e) => {
    const elegido = e.target.files[0] ?? null;
    const error = elegido ? validarCv(elegido) : '';
    setErrores((actual) => ({ ...actual, cv: error || undefined }));
    setArchivo(error ? null : elegido);
    if (error) e.target.value = '';
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (enviando) return;
    const encontrados = validarPostulacion(datos, archivo);
    // Si el archivo se rechazó al elegirlo, se conserva ese motivo en vez de "adjunta tu currículum".
    if (!archivo && errores.cv) encontrados.cv = errores.cv;
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) return;

    setErrorEnvio('');
    setEnviando(true);
    try {
      await postularAOferta({ solicitudId: id, datos, archivo });
      setEnviada(true);
    } catch (error) {
      setErrorEnvio(error.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-aqua-light">
      <CabeceraPublica />
      <main className="mx-auto max-w-xl px-4 py-6">
        <Link to="/ofertas" className={`text-sm font-bold text-orange-700 hover:underline ${foco}`}>← Volver a las ofertas</Link>

        {cargando ? (
          <p className="text-gray-700">Cargando oferta...</p>
        ) : errorCarga ? (
          <div className="mt-4"><Alerta>{errorCarga}</Alerta></div>
        ) : !oferta ? (
          <p role="status" className="mt-4 text-gray-700">Esta oferta ya no está disponible.</p>
        ) : enviada ? (
          <div role="status" className="mt-4 rounded-xl border border-green-300 bg-green-50 p-6 text-green-900">
            <h1 className="m-0 text-xl font-extrabold">¡Postulación enviada!</h1>
            <p className="mb-0">
              Recibimos tus antecedentes para <strong>{oferta.titulo}</strong>. El equipo de Reclutamiento los revisará y te contactará.
            </p>
          </div>
        ) : (
          <>
            <h1 className="mb-0 mt-3 text-2xl font-extrabold text-aqua-dark">Postular a {oferta.titulo}</h1>
            <p className="mt-1 text-sm text-gray-700">{oferta.cargo} · {oferta.ubicacion} · {oferta.modalidad}</p>

            <form onSubmit={enviar} noValidate className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
              {CAMPOS.map((campo) => (
                <Campo key={campo.clave} id={campo.clave} etiqueta={campo.etiqueta} error={errores[campo.clave]}>
                  <input
                    {...accesibilidad(campo.clave, errores[campo.clave])}
                    type={campo.tipo}
                    autoComplete={campo.autoComplete}
                    placeholder={campo.ejemplo}
                    value={datos[campo.clave]}
                    onChange={cambiar(campo)}
                    className={claseCampo(errores[campo.clave])}
                  />
                </Campo>
              ))}

              <Campo id="cv" etiqueta="Currículum (PDF, DOC o DOCX, máximo 5 MB)" error={errores.cv}>
                <input
                  {...accesibilidad('cv', errores.cv)}
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={elegirCv}
                  className={`${claseCampo(errores.cv)} file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-aqua-orange file:bg-transparent file:px-3 file:py-1 file:text-sm file:text-orange-700`}
                />
              </Campo>

              <p className="m-0 text-xs text-gray-600">
                Tus datos se usan solo para este proceso de selección (Leyes N° 19.628 y N° 21.719). Puedes pedir acceso,
                rectificación o supresión a Gestión de Personas.
              </p>

              {errorEnvio && <Alerta>{errorEnvio}</Alerta>}

              <button
                type="submit"
                disabled={enviando}
                className={`cursor-pointer rounded-lg border-none bg-aqua-orange px-5 py-3 text-base font-extrabold text-white hover:opacity-90 disabled:cursor-wait disabled:opacity-60 ${foco}`}
              >
                {enviando ? 'Enviando...' : 'Enviar postulación'}
              </button>
            </form>
          </>
        )}
      </main>
    </div>
  );
};

export default PostulacionPublica;
