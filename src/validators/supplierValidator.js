import {
  assertPlainObject,
  throwIfErrors,
  validateOptionalString,
  validateRequiredString
} from './common.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^[+\d\s().-]{5,30}$/;

/**
 * Valida y extrae por lista blanca los datos de un proveedor.
 */
export function validateSupplierPayload(body) {
  assertPlainObject(body);
  const errors = [];

  const name = validateRequiredString(
    body.name,
    'name',
    { min: 1, max: 120, label: 'nombre' },
    errors
  );

  const rawEmail = validateRequiredString(
    body.email,
    'email',
    { min: 5, max: 150, label: 'correo electrónico' },
    errors
  );
  const email = rawEmail.toLowerCase();
  if (rawEmail.length >= 5 && rawEmail.length <= 150 && !EMAIL_REGEX.test(email)) {
    errors.push({
      field: 'email',
      message: 'El correo electrónico no tiene un formato válido.'
    });
  }

  const phone = validateOptionalString(
    body.phone,
    'phone',
    { max: 30, label: 'teléfono' },
    errors
  );
  if (phone && phone.length <= 30 && !PHONE_REGEX.test(phone)) {
    errors.push({
      field: 'phone',
      message: 'El teléfono contiene caracteres no válidos o es demasiado corto.'
    });
  }

  const address = validateOptionalString(
    body.address,
    'address',
    { max: 250, label: 'dirección' },
    errors
  );

  throwIfErrors(errors);

  return { name, email, phone, address };
}
