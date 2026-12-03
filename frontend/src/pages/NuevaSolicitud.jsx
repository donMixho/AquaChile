import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { actualizarSolicitud, crearSolicitud, obtenerSolicitudPorId } from '../services/solicitudesService';
import { MODALIDADES } from '../utils/oferta';
import Alerta from '../components/Alerta';

const ESPERA_REDIRECCION_MS = 1200;

const FAMILIAS = ['Administración y Soporte', 'Ingeniería', 'Calidad y Procesos', 'Operaciones', 'Mantenimiento', 'Jefatura'];

const claseCampo = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100';
const claseEtiqueta = 'mb-1 block text-sm font-medium text-slate-700';

const FORMULARIO_VACIO = {
  titulo: '', cargo: '', familiaCargo: '', vacantes: 1, descripcion: '',
  ubicacion: '', modalidad: '', funciones: '', requisitos: '', beneficios: '',
  sueldoMin: '', sueldoMax: '', publicada: false
};

const deFila = (s) => ({
  titulo: s.titulo ?? '',
  cargo: s.cargo ?? '',
  familiaCargo: s.familia_cargo ?? '',
  vacantes: s.vacantes ?? 1,
  estado: s.estado,
  descripcion: s.descripcion ?? '',
  ubicacion: s.ubicacion ?? '',
  modalidad: s.modalidad ?? '',
  funciones: s.funciones ?? '',
  requisitos: s.requisitos ?? '',
  beneficios: s.beneficios ?? '',
  sueldoMin: s.sueldo_min ?? '',
  sueldoMax: s.sueldo_max ?? '',
  publicada: Boolean(s.publicada)
});

const AREAS = [
  ['funciones', 'Funciones principales'],
  ['requisitos', 'Requisitos'],
  ['beneficios', 'Beneficios']
];

function NuevaSolicitud() {
  const navigate = useNavigate();
  const { id } = useParams();
  const editando = Boolean(id);
  const [formulario, setFormulario] = useState(FORMULARIO_VACIO);
  const [cargando, setCargando] = useState(editando);
  const [noDisponible, setNoDisponible] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [exito, setExito] = useState(false);

  useEffect(() => {
    if (!id) return undefined;
    let activo = true;
    obtenerSolicitudPorId(id)
      .then((fila) => {
        if (!activo) return;
        if (fila) setFormulario(deFila(fila));
        else setNoDisponible(`La solicitud #${id} no existe.`);
      })
      .catch((e) => activo && setNoDisponible(e.message))
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, [id]);

  // Tras guardar se muestra el aviso y se vuelve al listado.
  useEffect(() => {
    if (!exito) return undefined;
    const temporizador = setTimeout(() => navigate('/solicitudes'), ESPERA_REDIRECCION_MS);
    return () => clearTimeout(temporizador);
  }, [exito, navigate]);

  const cambiar = (campo) => (e) => {
    const valor = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (guardando) return;
    const { sueldoMin, sueldoMax } = formulario;
    if (sueldoMin && sueldoMax && Number(sueldoMin) > Number(sueldoMax)) {
      setError('El sueldo mínimo no puede superar al máximo.');
      return;
    }
    setError('');
    setGuardando(true);
    try {
      if (editando) await actualizarSolicitud(id, formulario);
      else await crearSolicitud(formulario);
      setExito(true);
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  };

  const titulo = editando ? 'Editar Solicitud' : 'Nueva Solicitud';

  if (cargando || noDisponible) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <h1 className="mb-6 text-2xl font-bold text-slate-800">{titulo}</h1>
        {cargando ? <p className="text-slate-600">Cargando solicitud...</p> : <Alerta>{noDisponible}</Alerta>}
      </div>
    );
  }

  const familias = !formulario.familiaCargo || FAMILIAS.includes(formulario.familiaCargo)
    ? FAMILIAS
    : [...FAMILIAS, formulario.familiaCargo];

  return (
    <div className="mx-auto max-w-3xl p-6">
      <h1 className="mb-6 text-2xl font-bold text-slate-800">{titulo}</h1>

      <form onSubmit={enviar} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <label htmlFor="titulo" className={claseEtiqueta}>Título</label>
            <input id="titulo" type="text" required className={claseCampo} value={formulario.titulo}
              onChange={cambiar('titulo')} placeholder="Ej: Reposición turno noche" />
          </div>

          <div>
            <label htmlFor="cargo" className={claseEtiqueta}>Cargo</label>
            <input id="cargo" type="text" required className={claseCampo} value={formulario.cargo}
              onChange={cambiar('cargo')} placeholder="Ej: Analista de Operaciones" />
          </div>

          <div>
            <label htmlFor="familia" className={claseEtiqueta}>Familia de Cargo</label>
            <select id="familia" required className={claseCampo} value={formulario.familiaCargo}
              onChange={cambiar('familiaCargo')}>
              <option value="" disabled>Selecciona una familia</option>
              {familias.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>

          <div>
            <label htmlFor="vacantes" className={claseEtiqueta}>Vacantes</label>
            <input id="vacantes" type="number" min="1" required className={claseCampo}
              value={formulario.vacantes} onChange={cambiar('vacantes')} />
          </div>

          <div>
            <label htmlFor="modalidad" className={claseEtiqueta}>Modalidad</label>
            <select id="modalidad" className={claseCampo} value={formulario.modalidad} onChange={cambiar('modalidad')}>
              <option value="">Por definir</option>
              {MODALIDADES.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="ubicacion" className={claseEtiqueta}>Ubicación</label>
            <input id="ubicacion" type="text" className={claseCampo} value={formulario.ubicacion}
              onChange={cambiar('ubicacion')} placeholder="Ej: Puerto Montt" />
          </div>

          <div>
            <label htmlFor="sueldo-min" className={claseEtiqueta}>Sueldo mínimo (CLP)</label>
            <input id="sueldo-min" type="number" min="0" className={claseCampo} value={formulario.sueldoMin}
              onChange={cambiar('sueldoMin')} />
          </div>

          <div>
            <label htmlFor="sueldo-max" className={claseEtiqueta}>Sueldo máximo (CLP)</label>
            <input id="sueldo-max" type="number" min="0" className={claseCampo} value={formulario.sueldoMax}
              onChange={cambiar('sueldoMax')} />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="descripcion" className={claseEtiqueta}>Descripción</label>
            <textarea id="descripcion" rows="4" className={claseCampo} value={formulario.descripcion}
              onChange={cambiar('descripcion')} />
          </div>

          {AREAS.map(([campo, etiqueta]) => (
            <div key={campo} className="md:col-span-2">
              <label htmlFor={campo} className={claseEtiqueta}>{etiqueta}</label>
              <textarea id={campo} rows="3" className={claseCampo} value={formulario[campo]}
                onChange={cambiar(campo)} placeholder="Un elemento por línea" />
            </div>
          ))}

          <label className="flex items-center gap-2 text-sm font-medium text-slate-700 md:col-span-2">
            <input type="checkbox" checked={formulario.publicada} onChange={cambiar('publicada')} />
            Publicar en el portal público de ofertas
          </label>
        </div>

        {error && <div className="mt-4"><Alerta>{error}</Alerta></div>}
        {exito && (
          <div className="mt-4">
            <Alerta tipo="exito">¡Solicitud {editando ? 'actualizada' : 'creada'} exitosamente! Volviendo al listado...</Alerta>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <Link
            to="/solicitudes"
            aria-disabled={guardando || exito}
            className={`inline-flex items-center justify-center rounded-lg border border-aqua-orange bg-transparent px-4 py-2 text-sm font-medium text-aqua-orange transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 ${guardando || exito ? 'pointer-events-none opacity-50' : ''}`}
          >
            Cancelar
          </Link>
          <button
            type="submit"
            disabled={guardando || exito}
            className="inline-flex items-center justify-center rounded-lg bg-aqua-orange px-4 py-2 text-sm font-medium text-white shadow-sm transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 disabled:opacity-70 disabled:cursor-wait"
          >
            {guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Crear Solicitud'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default NuevaSolicitud;
