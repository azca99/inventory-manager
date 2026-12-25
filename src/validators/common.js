import { AppError } from '../middlewares/errorHandler.js';

const POSITIVE_INT_REGEX = /^[1-9]\d*$/;
const MAX_SAFE_SQLITE_INT = 2147483647;

/**
 * Valida un parámetro de ruta :id como entero estrictamente positivo.
 */
export function parsePositiveIntId(raw, fieldName = 'id') {
  const str = typeof raw === 'number' ? String(raw) : raw;
  if (typeof str !== 'string' || !POSITIVE_INT_REGEX.test(str)) {
    throw new AppError(
      400,
      'INVALID_ID',
      `El parámetro '${fieldName}' debe ser un número entero positivo.`,
      [{ field: fieldName, message: 'Debe ser un entero positivo.' }]
    );
  }

  const parsed = Number(str);
  if (!Number.isSafeInteger(parsed) || parsed > MAX_SAFE_SQLITE_INT) {
    throw new AppError(
      400,
      'INVALID_ID',
      `El parámetro '${fieldName}' está fuera de rango.`,
      [{ field: fieldName, message: 'Identificador fuera de rango.' }]
    );
  }

  return parsed;
}

/**
 * Valida un filtro entero positivo opcional procedente de query string.
 */
export function parseOptionalPositiveIntQuery(raw, fieldName) {
  if (raw === undefined || raw === null || raw === '') {
    return null;
  }

  if (typeof raw !== 'string' || !POSITIVE_INT_REGEX.test(raw)) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `El filtro '${fieldName}' debe ser un número entero positivo.`,
      [{ field: fieldName, message: 'Debe ser un entero positivo.' }]
    );
  }

  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed > MAX_SAFE_SQLITE_INT) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `El filtro '${fieldName}' está fuera de rango.`,
      [{ field: fieldName, message: 'Valor fuera de rango.' }]
    );
  }

  return parsed;
}

/**
 * Valida el parámetro opcional ?search=...
 */
export function parseOptionalSearchQuery(raw) {
  if (raw === undefined || raw === null || raw === '') {
    return '';
  }

  if (typeof raw !== 'string') {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'El parámetro de búsqueda debe ser una cadena de texto.',
      [{ field: 'search', message: 'Debe ser texto.' }]
    );
  }

  const trimmed = raw.trim();
  if (trimmed.length > 100) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'El parámetro de búsqueda no puede superar los 100 caracteres.',
      [{ field: 'search', message: 'Máximo 100 caracteres.' }]
    );
  }

  return trimmed;
}

/**
 * Garantiza que el cuerpo de la petición es un objeto JSON plano.
 */
export function assertPlainObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'El cuerpo de la petición debe ser un objeto JSON.'
    );
  }
}

/**
 * Valida y normaliza una cadena obligatoria.
 */
export function validateRequiredString(
  value,
  field,
  { min = 1, max = 150, label = field },
  errors
) {
  if (typeof value !== 'string') {
    errors.push({ field, message: `El campo ${label} es obligatorio y debe ser texto.` });
    return '';
  }

  const trimmed = value.trim();
  if (trimmed.length < min) {
    errors.push({
      field,
      message:
        min === 1
          ? `El campo ${label} no puede estar vacío.`
          : `El campo ${label} debe tener al menos ${min} caracteres.`
    });
    return trimmed;
  }

  if (trimmed.length > max) {
    errors.push({
      field,
      message: `El campo ${label} no puede superar los ${max} caracteres.`
    });
  }

  return trimmed;
}

/**
 * Valida y normaliza una cadena opcional (por defecto '').
 */
export function validateOptionalString(
  value,
  field,
  { max = 500, label = field },
  errors
) {
  if (value === undefined || value === null) {
    return '';
  }

  if (typeof value !== 'string') {
    errors.push({ field, message: `El campo ${label} debe ser una cadena de texto.` });
    return '';
  }

  const trimmed = value.trim();
  if (trimmed.length > max) {
    errors.push({
      field,
      message: `El campo ${label} no puede superar los ${max} caracteres.`
    });
  }

  return trimmed;
}

/**
 * Lanza AppError 400 si existen errores de validación acumulados.
 */
export function throwIfErrors(errors) {
  if (errors.length > 0) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Los datos proporcionados no son válidos.',
      errors
    );
  }
}

/**
 * Escapa comodines LIKE (% y _) para búsquedas seguras con ESCAPE '\'.
 */
export function escapeLikePattern(term) {
  return term.replace(/[\\%_]/g, '\\$&');
}
