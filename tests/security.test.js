import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createTestServer } from './helpers/testServer.js';

describe('Seguridad básica y gestión de errores', () => {
  let ctx;

  beforeEach(async () => {
    ctx = await createTestServer({ seed: true });
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('incluye cabeceras HTTP defensivas y oculta X-Powered-By', async () => {
    const res = await ctx.request('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.match(res.headers.get('content-security-policy') || '', /default-src 'self'/);
    assert.match(res.headers.get('content-security-policy') || '', /script-src 'self'/);
    assert.match(res.headers.get('content-security-policy') || '', /frame-ancestors 'none'/);
  });

  it('rechaza JSON malformado (400 INVALID_JSON) y cuerpos mayores a 16 KB (413 PAYLOAD_TOO_LARGE)', async () => {
    const malformed = await ctx.request('/api/categories', {
      method: 'POST',
      rawBody: '{ "name": "incompleto"'
    });
    assert.equal(malformed.status, 400);
    assert.equal(malformed.json.error.code, 'INVALID_JSON');

    const oversized = await ctx.request('/api/categories', {
      method: 'POST',
      body: { name: 'Grande', description: 'a'.repeat(20000) }
    });
    assert.equal(oversized.status, 413);
    assert.equal(oversized.json.error.code, 'PAYLOAD_TOO_LARGE');
  });

  it('resiste cadenas de inyección SQL en búsquedas y campos de texto sin alterar tablas', async () => {
    const sqli = "' OR 1=1; DROP TABLE products; --";

    const searchRes = await ctx.request(
      `/api/products?search=${encodeURIComponent(sqli)}`
    );
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.json.meta.total, 0);

    const createRes = await ctx.request('/api/categories', {
      method: 'POST',
      body: { name: sqli, description: "test' OR '1'='1" }
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.json.data.name, sqli);

    // Confirmar que la tabla products sigue intacta con sus 8 registros
    const productsAfter = await ctx.request('/api/products');
    assert.equal(productsAfter.status, 200);
    assert.equal(productsAfter.json.meta.total, 8);
  });

  it('escapa comodines LIKE (% y _) para evitar coincidencias arbitrarias en búsquedas', async () => {
    const res = await ctx.request('/api/products?search=%25');
    assert.equal(res.status, 200);
    assert.equal(res.json.meta.total, 0);
  });

  it('no filtra rutas de usuario no saneadas ni stack traces en errores 404 y 500', async () => {
    const notFound = await ctx.request('/api/probe-no-reflect-12345');
    assert.equal(notFound.status, 404);
    assert.equal(notFound.json.error.code, 'NOT_FOUND');
    assert.equal(notFound.text.includes('probe-no-reflect-12345'), false);

    // Simular error interno inesperado cerrando la BD en memoria de la instancia de prueba
    ctx.db.close();
    const internalErr = await ctx.request('/api/products');
    assert.equal(internalErr.status, 500);
    assert.equal(internalErr.json.error.code, 'INTERNAL_ERROR');
    assert.equal(internalErr.text.includes('at '), false);
    assert.equal(internalErr.text.includes('SQLITE'), false);
    assert.equal(internalErr.text.includes('src/'), false);
  });

  it('restringe el arranque del servidor a localhost rechazando HOST=0.0.0.0', () => {
    const result = spawnSync(process.execPath, ['src/server.js'], {
      env: { ...process.env, HOST: '0.0.0.0', PORT: '0' },
      encoding: 'utf8'
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Acceso restringido a localhost/);
  });
});
