import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestServer } from './helpers/testServer.js';

describe('Sistema y endpoint /api/health', () => {
  let ctx;

  before(async () => {
    ctx = await createTestServer({ seed: false });
  });

  after(async () => {
    await ctx.close();
  });

  it('GET /api/health devuelve 200 con estado ok y foreign_keys activas', async () => {
    const res = await ctx.request('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.json?.data?.status, 'ok');
    assert.equal(res.json?.data?.database, 'connected');
    assert.equal(res.json?.data?.foreign_keys, true);
  });

  it('GET /api/ruta-desconocida devuelve 404 JSON uniforme', async () => {
    const res = await ctx.request('/api/ruta-desconocida');
    assert.equal(res.status, 404);
    assert.equal(res.json?.error?.code, 'NOT_FOUND');
    assert.equal(typeof res.json?.error?.message, 'string');
  });

  it('GET / sirve la interfaz HTML estática', async () => {
    const res = await ctx.request('/', { headers: { Accept: 'text/html' } });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/html/i);
    assert.match(res.text, /Inventory Manager/);
  });
});
