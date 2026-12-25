import {
  assertPlainObject,
  throwIfErrors,
  validateOptionalString,
  validateRequiredString
} from './common.js';

/**
 * Valida y extrae por lista blanca los datos de una categoría.
 */
export function validateCategoryPayload(body) {
  assertPlainObject(body);
  const errors = [];

  const name = validateRequiredString(
    body.name,
    'name',
    { min: 1, max: 100, label: 'nombre' },
    errors
  );

  const description = validateOptionalString(
    body.description,
    'description',
    { max: 500, label: 'descripción' },
    errors
  );

  throwIfErrors(errors);

  return { name, description };
}
