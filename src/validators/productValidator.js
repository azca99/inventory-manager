import {
  assertPlainObject,
  throwIfErrors,
  validateOptionalString,
  validateRequiredString
} from './common.js';

const SKU_REGEX = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const MAX_PRICE = 999999999.99;
const MAX_STOCK = 2147483647;

/**
 * Valida y extrae por lista blanca los datos de un producto.
 * Garantiza que stock sea un número entero no negativo y price sea >= 0.
 */
export function validateProductPayload(body) {
  assertPlainObject(body);
  const errors = [];

  const rawSku = validateRequiredString(
    body.sku,
    'sku',
    { min: 2, max: 50, label: 'SKU' },
    errors
  );
  const sku = rawSku.toUpperCase();
  if (rawSku.length >= 2 && rawSku.length <= 50 && !SKU_REGEX.test(sku)) {
    errors.push({
      field: 'sku',
      message: 'El SKU solo puede contener letras, números, puntos, guiones y guiones bajos.'
    });
  }

  const name = validateRequiredString(
    body.name,
    'name',
    { min: 1, max: 150, label: 'nombre' },
    errors
  );

  const description = validateOptionalString(
    body.description,
    'description',
    { max: 1000, label: 'descripción' },
    errors
  );

  let price = 0;
  if (typeof body.price !== 'number' || !Number.isFinite(body.price)) {
    errors.push({
      field: 'price',
      message: 'El precio es obligatorio y debe ser un número válido.'
    });
  } else if (body.price < 0 || body.price > MAX_PRICE) {
    errors.push({
      field: 'price',
      message: `El precio debe estar entre 0 y ${MAX_PRICE}.`
    });
  } else {
    price = Math.round(body.price * 100) / 100;
  }

  let stock = 0;
  if (typeof body.stock !== 'number' || !Number.isInteger(body.stock)) {
    errors.push({
      field: 'stock',
      message: 'El stock es obligatorio y debe ser un número entero.'
    });
  } else if (body.stock < 0 || body.stock > MAX_STOCK) {
    errors.push({
      field: 'stock',
      message: `El stock debe ser un número entero mayor o igual a 0.`
    });
  } else {
    stock = body.stock;
  }

  let category_id = 0;
  if (
    typeof body.category_id !== 'number' ||
    !Number.isInteger(body.category_id) ||
    body.category_id <= 0 ||
    body.category_id > MAX_STOCK
  ) {
    errors.push({
      field: 'category_id',
      message: 'La categoría es obligatoria y debe ser un identificador entero positivo.'
    });
  } else {
    category_id = body.category_id;
  }

  let supplier_id = 0;
  if (
    typeof body.supplier_id !== 'number' ||
    !Number.isInteger(body.supplier_id) ||
    body.supplier_id <= 0 ||
    body.supplier_id > MAX_STOCK
  ) {
    errors.push({
      field: 'supplier_id',
      message: 'El proveedor es obligatorio y debe ser un identificador entero positivo.'
    });
  } else {
    supplier_id = body.supplier_id;
  }

  throwIfErrors(errors);

  return {
    sku,
    name,
    description,
    price,
    stock,
    category_id,
    supplier_id
  };
}
