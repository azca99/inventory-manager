/**
 * Error controlado de aplicación con código HTTP y formato uniforme.
 */
export class AppError extends Error {
  constructor(status, code, message, details = []) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Responde 404 JSON para cualquier ruta bajo /api no emparejada.
 */
export function apiNotFoundHandler(req, res, next) {
  next(
    new AppError(404, 'NOT_FOUND', `Ruta no encontrada: ${req.method} ${req.originalUrl}`)
  );
}

function mapSqliteConstraintError(err, method) {
  const msg = String(err.message || '');

  if (msg.includes('UNIQUE constraint failed')) {
    if (msg.includes('products.sku')) {
      return new AppError(
        409,
        'CONFLICT',
        'Ya existe un producto con el SKU indicado.',
        [{ field: 'sku', message: 'El SKU ya está en uso.' }]
      );
    }
    if (msg.includes('categories.name')) {
      return new AppError(
        409,
        'CONFLICT',
        'Ya existe una categoría con ese nombre.',
        [{ field: 'name', message: 'El nombre de la categoría ya está en uso.' }]
      );
    }
    if (msg.includes('suppliers.email')) {
      return new AppError(
        409,
        'CONFLICT',
        'Ya existe un proveedor con ese correo electrónico.',
        [{ field: 'email', message: 'El correo electrónico ya está registrado.' }]
      );
    }
    return new AppError(409, 'CONFLICT', 'Ya existe un registro con un valor único duplicado.');
  }

  if (msg.includes('FOREIGN KEY constraint failed')) {
    if (method === 'DELETE') {
      return new AppError(
        409,
        'REFERENTIAL_INTEGRITY_CONFLICT',
        'No se puede eliminar el registro porque tiene productos asociados.'
      );
    }
    return new AppError(
      400,
      'INVALID_REFERENCE',
      'La categoría o el proveedor indicado no existe.'
    );
  }

  if (
    msg.includes('CHECK constraint failed') ||
    msg.includes('NOT NULL constraint failed')
  ) {
    return new AppError(
      400,
      'VALIDATION_ERROR',
      'Los datos no cumplen las restricciones de integridad de la base de datos.'
    );
  }

  return null;
}

/**
 * Middleware global de gestión de errores.
 */
export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let handledError = null;

  if (err instanceof AppError) {
    handledError = err;
  } else if (err?.type === 'entity.too.large' || err?.status === 413) {
    handledError = new AppError(
      413,
      'PAYLOAD_TOO_LARGE',
      'El cuerpo de la petición supera el tamaño máximo permitido (16 KB).'
    );
  } else if (
    err?.type === 'entity.parse.failed' ||
    (err instanceof SyntaxError && err?.status === 400)
  ) {
    handledError = new AppError(
      400,
      'INVALID_JSON',
      'El cuerpo de la petición no contiene un JSON válido.'
    );
  } else if (
    err?.code === 'ERR_SQLITE_ERROR' ||
    /constraint failed/i.test(String(err?.message || ''))
  ) {
    handledError = mapSqliteConstraintError(err, req.method);
  }

  if (handledError) {
    const payload = {
      error: {
        code: handledError.code,
        message: handledError.message
      }
    };
    if (handledError.details && handledError.details.length > 0) {
      payload.error.details = handledError.details;
    }
    return res.status(handledError.status).json(payload);
  }

  console.error('[Error interno]', err);
  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Ha ocurrido un error interno en el servidor.'
    }
  });
}
