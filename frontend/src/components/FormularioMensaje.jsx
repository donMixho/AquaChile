import { useContext, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { DESTINATARIOS, ETIQUETAS_DESTINATARIO, enviarMensaje } from '../services/mensajesService';

const campo = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-aqua-orange';

// Formulario rápido del Admin para enviar un mensaje o tarea al equipo.
const FormularioMensaje = () => {
  const auth = useContext(AuthContext);
  const [datos, setDatos] = useState({ destinatario_rol: 'reclutador', asunto: '', contenido: '' });
  const [aviso, setAviso] = useState(null);
  const [enviando, setEnviando] = useState(false);

  const cambiar = (e) => setDatos((d) => ({ ...d, [e.target.name]: e.target.value }));

  const enviar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    const r = await enviarMensaje(datos, { correo: auth?.user?.email, rol: auth?.rol ?? 'admin' });
    setEnviando(false);
    if (!r.ok) {
      setAviso({ tipo: 'error', texto: r.error });
      return;
    }
    setAviso({ tipo: 'ok', texto: `Mensaje enviado a ${ETIQUETAS_DESTINATARIO[datos.destinatario_rol]}.` });
    setDatos((d) => ({ ...d, asunto: '', contenido: '' }));
  };

  return (
    <section aria-labelledby="titulo-mensaje" className="flex flex-col gap-3">
      <h2 id="titulo-mensaje" className="m-0 text-lg font-bold text-aqua-dark">Enviar mensaje al equipo</h2>
      <form onSubmit={enviar} className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[200px_1fr]">
          <label className="text-sm font-semibold text-gray-700">
            Para
            <select name="destinatario_rol" value={datos.destinatario_rol} onChange={cambiar} className={campo}>
              {DESTINATARIOS.map((d) => (
                <option key={d} value={d}>{ETIQUETAS_DESTINATARIO[d]}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-semibold text-gray-700">
            Asunto
            <input name="asunto" value={datos.asunto} onChange={cambiar} maxLength={120} className={campo} />
          </label>
        </div>
        <label className="text-sm font-semibold text-gray-700">
          Mensaje o tarea
          <textarea name="contenido" value={datos.contenido} onChange={cambiar} rows={3} maxLength={2000} className={campo} />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={enviando}
            className="rounded-lg bg-aqua-orange px-5 py-2 text-sm font-extrabold text-white hover:bg-[#d9561a] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqua-orange"
          >
            {enviando ? 'Enviando…' : 'Enviar'}
          </button>
          {aviso && (
            <span role="status" className={`text-sm ${aviso.tipo === 'ok' ? 'text-green-700' : 'text-red-700'}`}>
              {aviso.texto}
            </span>
          )}
        </div>
      </form>
    </section>
  );
};

export default FormularioMensaje;
