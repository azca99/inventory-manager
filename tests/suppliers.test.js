import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTestServer } from './helpers/testServer.js';

describe('API REST — Proveedores (/api/suppliers)', () => {
  let ctx;

  beforeEach(async () => {
    ctx = await createTestServer({ seed: true });
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('GET /api/suppliers lista los proveedores con product_count y soporta ?search=', async () => {
    const all = await ctx.request('/api/suppliers');
    assert.equal(all.status, 200);
    assert.equal(all.json.meta.total, 4);

    const filtered = await ctx.request('/api/suppliers?search=tecnosur');
    assert.equal(filtered.status, 200);
    assert.equal(filtered.json.meta.total, 1);
    assert.equal(filtered.json.data[0].product_count, 3);
  });

  it('GET /api/suppliers/:id devuelve detalle y gestiona ID inválido (400) e inexistente (404)', async () => {
    const ok = await ctx.request('/api/suppliers/1');
    assert.equal(ok.status, 200);
    assert.equal(ok.json.data.id, 1);

    const invalid = await ctx.request('/api/suppliers/0');
    assert.equal(invalid.status, 400);
    assert.equal(invalid.json.error.code, 'INVALID_ID');

    const missing = await ctx.request('/api/suppliers/9999');
    assert.equal(missing.status, 404);
    assert.equal(missing.json.error.code, 'NOT_FOUND');
  });

  it('CRUD completo: POST (201) -> PUT (200) -> DELETE (204) -> GET (404)', async () => {
    const created = await ctx.request('/api/suppliers', {
      method: 'POST',
      body: {
        name: 'EcoOffice S.L.',
        email: '  VENTAS@EcoOffice.example.com  ',
        phone: '+34 912 345 678',
        address: 'Calle Verde 12, Sevilla'
      }
    });
    assert.equal(created.status, 201);
    assert.equal(created.json.data.email, 'ventas@ecooffice.example.com');

    const id = created.json.data.id;

    const updated = await ctx.request(`/api/suppliers/${id}`, {
      method: 'PUT',
      body: {
        name: 'EcoOffice Ibérica S.L.',
        email: 'pedidos@ecooffice.example.com',
        phone: '+34 912 345 999',
        address: 'Av. Sostenible 20, Sevilla'
      }
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.json.data.name, 'EcoOffice Ibérica S.L.');
    assert.equal(updated.json.data.email, 'pedidos@ecooffice.example.com');

    const deleted = await ctx.request(`/api/suppliers/${id}`, {
      method: 'DELETE'
    });
    assert.equal(deleted.status, 204);

    const afterDelete = await ctx.request(`/api/suppliers/${id}`);
    assert.equal(afterDelete.status, 404);
  });

  it('valida campos obligatorios, formato de email y teléfono con 400', async () => {
    const empty = await ctx.request('/api/suppliers', {
      method: 'POST',
      body: { name: '', email: '' }
    });
    assert.equal(empty.status, 400);
    assert.equal(empty.json.error.code, 'VALIDATION_ERROR');
    const fields = empty.json.error.details.map((d) => d.field);
    assert.ok(fields.includes('name'));
    assert.ok(fields.includes('email'));

    const badEmail = await ctx.request('/api/suppliers', {
      method: 'POST',
      body: { name: 'Proveedor X', email: 'correo-invalido' }
    });
    assert.equal(badEmail.status, 400);
    assert.equal(badEmail.json.error.details[0].field, 'email');

    const badPhone = await ctx.request('/api/suppliers', {
      method: 'POST',
      body: { name: 'Proveedor X', email: 'ok@example.com', phone: 'abc!' }
    });
    assert.equal(badPhone.status, 400);
    assert.equal(badPhone.json.error.details[0].field, 'phone');
  });

  it('rechaza emails duplicados (insensible a mayúsculas) en POST y PUT con 409', async () => {
    const dupPost = await ctx.request('/api/suppliers', {
      method: 'POST',
      body: {
        name: 'Duplicado',
        email: 'VENTAS@TECNOSUR.EXAMPLE.COM'
      }
    });
    assert.equal(dupPost.status, 409);
    assert.equal(dupPost.json.error.code, 'CONFLICT');

    const dupPut = await ctx.request('/api/suppliers/1', {
      method: 'PUT',
      body: {
        name: 'TecnoSur',
        email: 'pedidos@oficonfort.example.com'
      }
    });
    assert.equal(dupPut.status, 409);
    assert.equal(dupPut.json.error.code, 'CONFLICT');
  });

  it('impide eliminar un proveedor con productos asociados (409 integridad referencial)', async () => {
    const res = await ctx.request('/api/suppliers/1', { method: 'DELETE' });
    assert.equal(res.status, 409);
    assert.equal(res.json.error.code, 'REFERENTIAL_INTEGRITY_CONFLICT');

    const stillExists = await ctx.request('/api/suppliers/1');
    assert.equal(stillExists.status, 200);
  });
});
