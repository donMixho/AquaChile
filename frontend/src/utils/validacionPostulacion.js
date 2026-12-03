import { rutValido } from './rut';
import { limpiarTelefono } from './telefono';

export const TAMANO_MAX_CV = 5 * 1024 * 1024;

export const TIPOS_CV = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
};

export const extensionDe = (archivo) => String(archivo?.name ?? '').split('.').pop().toLowerCase();

// Devuelve el mensaje de error del archivo, o '' si es aceptable.
export const validarCv = (archivo) => {
  if (!archivo) return 'Adjunta tu currículum.';
  if (!Object.hasOwn(TIPOS_CV, extensionDe(archivo))) return 'Formato no permitido. Usa PDF, DOC o DOCX.';
  if (archivo.size === 0) return 'El archivo está vacío.';
  if (archivo.size > TAMANO_MAX_CV) return 'El archivo supera el máximo de 5 MB.';
  return '';
};

export const emailValido = (email) =>
  /^[^@\s]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(email);

// Solo incluye los campos con error.
export const validarPostulacion = ({ nombre, rut, email, telefono }, archivo) => {
  const errores = {
    nombre: nombre.trim().split(/\s+/).length < 2 ? 'Ingresa tu nombre y apellido.' : '',
    rut: rutValido(rut) ? '' : 'El RUT no es válido. Revisa el número y el dígito verificador.',
    email: emailValido(email) ? '' : 'Ingresa un correo electrónico con formato válido.',
    telefono: limpiarTelefono(telefono).length === 9 ? '' : 'Ingresa los 9 dígitos del móvil, por ejemplo 9 9555 9205.',
    cv: validarCv(archivo)
  };
  return Object.fromEntries(Object.entries(errores).filter(([, mensaje]) => mensaje));
};
