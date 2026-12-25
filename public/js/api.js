/**
 * Error estructurado devuelto por la API REST o por fallos de red.
 */
export class ApiError extends Error {
  constructor(status, code, message, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = Array.isArray(details) ? details : [];
  }
}

const API_BASE = '/api';

/**
 * Ejecuta una petición HTTP contra la API REST con manejo uniforme de JSON y errores.
 */
export async function request(path, { method = 'GET', body, params } = {}) {
  let url = `${API_BASE}${path}`;

  if (params && typeof params === 'object') {
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        searchParams.set(key, String(value).trim());
      }
    }
    const query = searchParams.toString();
    if (query) {
      url += `?${query}`;
    }
  }

  const headers = { Accept: 'application/json' };
  const options = { method, headers };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'No se ha podido conectar con el servidor. Comprueba que la aplicación esté en ejecución.'
    );
  }

  if (response.status === 204) {
    return null;
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const err = payload?.error;
    throw new ApiError(
      response.status,
      err?.code || 'HTTP_ERROR',
      err?.message || `Error del servidor (HTTP ${response.status}).`,
      err?.details || []
    );
  }

  return payload;
}

export const api = {
  getHealth: () => request('/health'),
  list: (resource, params) => request(`/${resource}`, { params }),
  getById: (resource, id) => request(`/${resource}/${encodeURIComponent(id)}`),
  create: (resource, payload) =>
    request(`/${resource}`, { method: 'POST', body: payload }),
  update: (resource, id, payload) =>
    request(`/${resource}/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  remove: (resource, id) =>
    request(`/${resource}/${encodeURIComponent(id)}`, { method: 'DELETE' })
};
