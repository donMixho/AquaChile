// Traduce una fila de `solicitudes` a la oferta que ve el público. Las columnas del portal son
// opcionales (docs/migracion_portal_ofertas.sql), así que cada campo tiene un valor de respaldo.
export const MODALIDADES = ['Presencial', 'Híbrida', 'Remota'];

const SIN_DATO = 'Por definir';

export const lineas = (texto) =>
  String(texto ?? '')
    .split('\n')
    .map((linea) => linea.replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean);

const pesos = (numero) => `$${Number(numero).toLocaleString('es-CL')}`;

export const formatearSueldo = (minimo, maximo) => {
  const desde = Number(minimo) || 0;
  const hasta = Number(maximo) || 0;
  if (desde && hasta && desde !== hasta) return `${pesos(desde)} - ${pesos(hasta)} CLP`;
  if (desde && hasta) return `${pesos(desde)} CLP`;
  if (desde) return `Desde ${pesos(desde)} CLP`;
  if (hasta) return `Hasta ${pesos(hasta)} CLP`;
  return 'A convenir';
};

export const aOferta = (fila) => {
  const fecha = fila.publicada_en ?? fila.created_at;
  return {
    id: fila.id,
    titulo: fila.titulo || fila.cargo,
    cargo: fila.cargo,
    categoria: fila.familia_cargo || 'Sin categoría',
    ubicacion: fila.ubicacion || SIN_DATO,
    modalidad: fila.modalidad || SIN_DATO,
    fecha: fecha ? new Date(fecha).toLocaleDateString('es-CL') : SIN_DATO,
    cupos: fila.vacantes ?? 1,
    descripcion: fila.descripcion || 'Sin descripción.',
    funciones: lineas(fila.funciones),
    requisitos: lineas(fila.requisitos),
    beneficios: lineas(fila.beneficios),
    sueldo: formatearSueldo(fila.sueldo_min, fila.sueldo_max)
  };
};
