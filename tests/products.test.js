import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTestServer } from './helpers/testServer.js';

describe('API REST — Productos (/api/products)', () => {
  let ctx;

  beforeEach(async () => {
    ctx = await createTestServer({ seed: true });
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('GET /api/products devuelve productos enriquecidos con categoría y proveedor', async () => {
    const res = await ctx.request('/api/products');
    assert.equal(res.status, 200);
    assert.equal(res.json.meta.total, 8);
    for (const product of res.json.data) {
      assert.equal(typeof product.category_name, 'string');
      assert.equal(typeof product.supplier_name, 'string');
      assert.ok(product.category_name.length > 0);
      assert.ok(product.supplier_name.length > 0);
    }
  });

  it('GET /api/products soporta filtros combinados (search, category_id, supplier_id) y valida query params', async () => {
    const bySearch = await ctx.request('/api/products?search=ELEC-MON-27');
    assert.equal(bySearch.status, 200);
    assert.equal(bySearch.json.meta.total, 1);
    assert.equal(bySearch.json.data[0].sku, 'ELEC-MON-27');

    const byCategory = await ctx.request('/api/products?category_id=1');
    assert.equal(byCategory.status, 200);
    assert.equal(byCategory.json.meta.total, 3);
    assert.ok(byCategory.json.data.every((p) => p.category_id === 1));

    const combinedEmpty = await ctx.request('/api/products?category_id=1&supplier_id=2');
    assert.equal(combinedEmpty.status, 200);
    assert.equal(combinedEmpty.json.meta.total, 0);

    const invalidFilter = await ctx.request('/api/products?category_id=no-numero');
    assert.equal(invalidFilter.status, 400);
    assert.equal(invalidFilter.json.error.code, 'VALIDATION_ERROR');
  });

  it('GET /api/products/:id gestiona recurso existente, ID inválido (400) e inexistente (404)', async () => {
    const ok = await ctx.request('/api/products/1');
    assert.equal(ok.status, 200);
    assert.equal(ok.json.data.id, 1);
    assert.equal(ok.json.data.category_name, 'Electrónica');

    const badId = await ctx.request('/api/products/-3');
    assert.equal(badId.status, 400);
    assert.equal(badId.json.error.code, 'INVALID_ID');

    const missing = await ctx.request('/api/products/9999');
    assert.equal(missing.status, 404);
    assert.equal(missing.json.error.code, 'NOT_FOUND');
  });

  it('CRUD completo: POST (201) -> PUT (200) -> DELETE (204) -> GET (404) e ignora campos no permitidos', async () => {
    const created = await ctx.request('/api/products', {
      method: 'POST',
      body: {
        sku: '  elec-hub-4p  ',
        name: 'Hub USB-C 4 Puertos',
        description: 'Adaptador compacto de aluminio',
        price: 19.995,
        stock: 10,
        category_id: 1,
        supplier_id: 1,
        role: 'admin',
        id: 999
      }
    });
    assert.equal(created.status, 201);
    assert.equal(created.json.data.sku, 'ELEC-HUB-4P');
    assert.equal(created.json.data.price, 20);
    assert.equal(created.json.data.stock, 10);
    assert.notEqual(created.json.data.id, 999);
    assert.equal(created.json.data.role, undefined);

    const id = created.json.data.id;

    const updated = await ctx.request(`/api/products/${id}`, {
      method: 'PUT',
      body: {
        sku: 'ELEC-HUB-4P',
        name: 'Hub USB-C 4 Puertos Pro',
        description: 'Actualizado',
        price: 24.5,
        stock: 0,
        category_id: 4,
        supplier_id: 4
      }
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.json.data.name, 'Hub USB-C 4 Puertos Pro');
    assert.equal(updated.json.data.stock, 0);
    assert.equal(updated.json.data.category_name, 'Redes y Conectividad');
    assert.equal(updated.json.data.supplier_name, 'NetLink Comunicaciones');

    const deleted = await ctx.request(`/api/products/${id}`, { method: 'DELETE' });
    assert.equal(deleted.status, 204);

    const afterDelete = await ctx.request(`/api/products/${id}`);
    assert.equal(afterDelete.status, 404);
  });

  it('valida campos obligatorios, precio negativo, stock negativo/decimal/cadena y SKU inválido con 400', async () => {
    const cases = [
      {
        label: 'campos vacíos',
        body: { sku: '', name: '   ', price: 10, stock: 1, category_id: 1, supplier_id: 1 },
        expectedField: 'sku'
      },
      {
        label: 'SKU con espacios',
        body: { sku: 'SKU CON ESPACIOS', name: 'Prod', price: 10, stock: 1, category_id: 1, supplier_id: 1 },
        expectedField: 'sku'
      },
      {
        label: 'precio negativo',
        body: { sku: 'VAL-01', name: 'Prod', price: -0.01, stock: 1, category_id: 1, supplier_id: 1 },
        expectedField: 'price'
      },
      {
        label: 'stock negativo',
        body: { sku: 'VAL-02', name: 'Prod', price: 10, stock: -1, category_id: 1, supplier_id: 1 },
        expectedField: 'stock'
      },
      {
        label: 'stock decimal',
        body: { sku: 'VAL-03', name: 'Prod', price: 10, stock: 2.5, category_id: 1, supplier_id: 1 },
        expectedField: 'stock'
      },
      {
        label: 'stock como cadena',
        body: { sku: 'VAL-04', name: 'Prod', price: 10, stock: '5', category_id: 1, supplier_id: 1 },
        expectedField: 'stock'
      }
    ];

    for (const tc of cases) {
      const res = await ctx.request('/api/products', { method: 'POST', body: tc.body });
      assert.equal(res.status, 400, `Falló caso: ${tc.label}`);
      assert.equal(res.json.error.code, 'VALIDATION_ERROR');
      assert.ok(
        res.json.error.details.some((d) => d.field === tc.expectedField),
        `Se esperaba error en '${tc.expectedField}' para ${tc.label}`
      );
    }
  });

  it('rechaza SKU duplicado (insensible a mayúsculas) en POST y PUT con 409', async () => {
    const dupPost = await ctx.request('/api/products', {
      method: 'POST',
      body: {
        sku: 'elec-mon-27',
        name: 'Duplicado',
        price: 100,
        stock: 2,
        category_id: 1,
        supplier_id: 1
      }
    });
    assert.equal(dupPost.status, 409);
    assert.equal(dupPost.json.error.code, 'CONFLICT');

    const dupPut = await ctx.request('/api/products/1', {
      method: 'PUT',
      body: {
        sku: 'ELEC-TEC-MEC',
        name: 'Monitor',
        price: 200,
        stock: 5,
        category_id: 1,
        supplier_id: 1
      }
    });
    assert.equal(dupPut.status, 409);
    assert.equal(dupPut.json.error.code, 'CONFLICT');
  });

  it('rechaza claves foráneas inexistentes (category_id y supplier_id) con 400', async () => {
    const badCategory = await ctx.request('/api/products', {
      method: 'POST',
      body: {
        sku: 'FK-TEST-1',
        name: 'Sin categoría',
        price: 15,
        stock: 2,
        category_id: 9999,
        supplier_id: 1
      }
    });
    assert.equal(badCategory.status, 400);
    assert.equal(badCategory.json.error.code, 'INVALID_REFERENCE');

    const badSupplier = await ctx.request('/api/products', {
      method: 'POST',
      body: {
        sku: 'FK-TEST-2',
        name: 'Sin proveedor',
        price: 15,
        stock: 2,
        category_id: 1,
        supplier_id: 9999
      }
    });
    assert.equal(badSupplier.status, 400);
    assert.equal(badSupplier.json.error.code, 'INVALID_REFERENCE');
  });

  it('SQLite rechaza directamente stock negativo, decimal o texto no numérico mediante CHECK', () => {
    const stmt = ctx.db.prepare(
      'INSERT INTO products (sku, name, description, price, stock, category_id, supplier_id) VALUES (?, ?, ?, ?, ?, 1, 1)'
    );
    for (const invalidStock of [-1, 3.14, 'no-entero']) {
      assert.throws(
        () => stmt.run(`SQL-CHK-${invalidStock}`, 'Test', '', 10, invalidStock),
        /CHECK constraint failed/
      );
    }
  });
});
