import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTestServer } from './helpers/testServer.js';

describe('API REST — Categorías (/api/categories)', () => {
  let ctx;

  beforeEach(async () => {
    ctx = await createTestServer({ seed: true });
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('GET /api/categories lista las categorías con product_count y total', async () => {
    const res = await ctx.request('/api/categories');
    assert.equal(res.status, 200);
    assert.equal(res.json.meta.total, 4);
    assert.equal(res.json.data.length, 4);
    const elec = res.json.data.find((c) => c.name === 'Electrónica');
    assert.ok(elec);
    assert.equal(elec.product_count, 3);
  });

  it('GET /api/categories?search= filtra por nombre o descripción', async () => {
    const res = await ctx.request('/api/categories?search=Oficina');
    assert.equal(res.status, 200);
    assert.ok(res.json.meta.total >= 1);
    assert.ok(res.json.data.every((c) =>
      `${c.name} ${c.description}`.toLowerCase().includes('oficina')
    ));
  });

  it('GET /api/categories/:id devuelve el detalle y rechaza IDs inválidos o inexistentes', async () => {
    const ok = await ctx.request('/api/categories/1');
    assert.equal(ok.status, 200);
    assert.equal(ok.json.data.id, 1);

    const invalid = await ctx.request('/api/categories/abc');
    assert.equal(invalid.status, 400);
    assert.equal(invalid.json.error.code, 'INVALID_ID');

    const missing = await ctx.request('/api/categories/9999');
    assert.equal(missing.status, 404);
    assert.equal(missing.json.error.code, 'NOT_FOUND');
  });

  it('CRUD completo: POST (201) -> PUT (200) -> DELETE (204) -> GET (404)', async () => {
    const created = await ctx.request('/api/categories', {
      method: 'POST',
      body: { name: '  Iluminación  ', description: 'Lámparas LED de escritorio' }
    });
    assert.equal(created.status, 201);
    assert.equal(created.json.data.name, 'Iluminación');
    assert.equal(created.json.data.product_count, 0);

    const id = created.json.data.id;

    const updated = await ctx.request(`/api/categories/${id}`, {
      method: 'PUT',
      body: { name: 'Iluminación LED', description: 'Bajo consumo' }
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.json.data.name, 'Iluminación LED');
    assert.equal(updated.json.data.description, 'Bajo consumo');

    const deleted = await ctx.request(`/api/categories/${id}`, {
      method: 'DELETE'
    });
    assert.equal(deleted.status, 204);
    assert.equal(deleted.text, '');

    const afterDelete = await ctx.request(`/api/categories/${id}`);
    assert.equal(afterDelete.status, 404);
  });

  it('rechaza nombres vacíos, tipos inválidos y cuerpos no objeto con 400', async () => {
    const empty = await ctx.request('/api/categories', {
      method: 'POST',
      body: { name: '   ' }
    });
    assert.equal(empty.status, 400);
    assert.equal(empty.json.error.code, 'VALIDATION_ERROR');
    assert.equal(empty.json.error.details[0].field, 'name');

    const tooLong = await ctx.request('/api/categories', {
      method: 'POST',
      body: { name: 'A'.repeat(101) }
    });
    assert.equal(tooLong.status, 400);

    const arrayBody = await ctx.request('/api/categories', {
      method: 'POST',
      body: []
    });
    assert.equal(arrayBody.status, 400);
  });

  it('rechaza nombres duplicados (insensible a mayúsculas) en POST y PUT con 409', async () => {
    const dupPost = await ctx.request('/api/categories', {
      method: 'POST',
      body: { name: 'electrónica' }
    });
    assert.equal(dupPost.status, 409);
    assert.equal(dupPost.json.error.code, 'CONFLICT');

    const dupPut = await ctx.request('/api/categories/1', {
      method: 'PUT',
      body: { name: 'MOBILIARIO' }
    });
    assert.equal(dupPut.status, 409);
    assert.equal(dupPut.json.error.code, 'CONFLICT');
  });

  it('impide eliminar una categoría con productos asociados (409 integridad referencial)', async () => {
    const res = await ctx.request('/api/categories/1', { method: 'DELETE' });
    assert.equal(res.status, 409);
    assert.equal(res.json.error.code, 'REFERENTIAL_INTEGRITY_CONFLICT');

    const stillExists = await ctx.request('/api/categories/1');
    assert.equal(stillExists.status, 200);
  });
});
