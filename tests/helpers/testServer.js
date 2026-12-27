import { openDatabase } from '../../src/db/database.js';
import { seedDatabase } from '../../src/db/seed.js';
import { createApp } from '../../src/app.js';

/**
 * Levanta una instancia aislada de la API con SQLite en memoria (:memory:)
 * en un puerto efímero local (127.0.0.1:0), completamente independiente de data/inventory.sqlite.
 *
 * @param {{ seed?: boolean }} [options]
 */
export async function createTestServer({ seed = true } = {}) {
  const db = openDatabase(':memory:');
  if (seed) {
    seedDatabase(db);
  }

  const app = createApp(db);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  async function request(path, { method = 'GET', body, rawBody, headers = {} } = {}) {
    const reqHeaders = { Accept: 'application/json', ...headers };
    let payload;

    if (rawBody !== undefined) {
      if (!reqHeaders['Content-Type']) {
        reqHeaders['Content-Type'] = 'application/json';
      }
      payload = rawBody;
    } else if (body !== undefined) {
      reqHeaders['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }

    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: reqHeaders,
      body: payload
    });

    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    return { status: res.status, headers: res.headers, json, text };
  }

  async function close() {
    await new Promise((resolve) => server.close(() => resolve()));
    try {
      db.close();
    } catch (err) {
      if (err?.code !== 'ERR_INVALID_STATE') {
        throw err;
      }
    }
  }

  return { db, app, server, baseUrl, request, close };
}
