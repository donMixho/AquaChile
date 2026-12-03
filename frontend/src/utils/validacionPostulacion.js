import { rutValido } from './rut';
import { limpiarTelefono } from './telefono';

export const TAMANO_MAX_CV = 5 * 1024 * 1024;

// Solo PDF: es el único formato que el asistente puede leer y el de menor riesgo (sin macros).
export const TIPOS_CV = { pdf: 'application/pdf' };
export const MAX_NOMBRE = 150;
export const MAX_EMAIL = 100;

export const extensionDe = (archivo) => String(archivo?.name ?? '').split('.').pop().toLowerCase();

// Devuelve el mensaje de error del archivo, o '' si es aceptable.
export const validarCv = (archivo) => {
  if (!archivo) return 'Adjunta tu currículum.';
  // Se exige extensión .pdf Y tipo MIME application/pdf (un .exe renombrado trae otro tipo).
  if (!Object.hasOwn(TIPOS_CV, extensionDe(archivo)) || archivo.type !== TIPOS_CV.pdf) {
    return 'Formato no permitido. Adjunta tu currículum en PDF.';
  }
  if (archivo.size === 0) return 'El archivo está vacío.';
  if (archivo.size > TAMANO_MAX_CV) return 'El archivo supera el máximo de 5 MB.';
  return '';
};

export const emailValido = (email) =>
  /^[^@\s]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(email);

// Solo incluye los campos con error.
export const validarPostulacion = ({ nombre, rut, email, telefono }, archivo) => {
  const errores = {
    nombre: nombre.trim().split(/\s+/).length < 2 ? 'Ingresa tu nombre y apellido.'
      : nombre.trim().length > MAX_NOMBRE ? `El nombre no puede superar ${MAX_NOMBRE} caracteres.` : '',
    rut: rutValido(rut) ? '' : 'El RUT no es válido. Revisa el número y el dígito verificador.',
    email: emailValido(email) && email.trim().length <= MAX_EMAIL ? '' : 'Ingresa un correo electrónico con formato válido.',
    telefono: limpiarTelefono(telefono).length === 9 ? '' : 'Ingresa los 9 dígitos del móvil, por ejemplo 9 9555 9205.',
    cv: validarCv(archivo)
  };
  return Object.fromEntries(Object.entries(errores).filter(([, mensaje]) => mensaje));
};
