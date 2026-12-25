import { escapeLikePattern } from '../validators/common.js';

export function createProductRepository(db) {
  const selectBase = `
    SELECT
      p.id,
      p.sku,
      p.name,
      p.description,
      p.price,
      p.stock,
      p.category_id,
      c.name AS category_name,
      p.supplier_id,
      s.name AS supplier_name,
      p.created_at,
      p.updated_at
    FROM products p
    INNER JOIN categories c ON c.id = p.category_id
    INNER JOIN suppliers s ON s.id = p.supplier_id
  `;

  const findByIdStmt = db.prepare(`
    ${selectBase}
    WHERE p.id = ?
  `);

  const insertStmt = db.prepare(`
    INSERT INTO products (sku, name, description, price, stock, category_id, supplier_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const updateStmt = db.prepare(`
    UPDATE products
    SET
      sku = ?,
      name = ?,
      description = ?,
      price = ?,
      stock = ?,
      category_id = ?,
      supplier_id = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `);

  const deleteStmt = db.prepare(`
    DELETE FROM products WHERE id = ?
  `);

  return {
    findAll({ search = '', categoryId = null, supplierId = null } = {}) {
      const conditions = [];
      const params = [];

      if (search) {
        const pattern = `%${escapeLikePattern(search)}%`;
        conditions.push("(p.name LIKE ? ESCAPE '\\' OR p.sku LIKE ? ESCAPE '\\')");
        params.push(pattern, pattern);
      }

      if (categoryId !== null) {
        conditions.push('p.category_id = ?');
        params.push(categoryId);
      }

      if (supplierId !== null) {
        conditions.push('p.supplier_id = ?');
        params.push(supplierId);
      }

      const whereClause =
        conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const sql = `${selectBase} ${whereClause} ORDER BY p.name COLLATE NOCASE ASC`;

      return db.prepare(sql).all(...params);
    },

    findById(id) {
      return findByIdStmt.get(id) ?? null;
    },

    create({ sku, name, description, price, stock, category_id, supplier_id }) {
      const result = insertStmt.run(
        sku,
        name,
        description,
        price,
        stock,
        category_id,
        supplier_id
      );
      return findByIdStmt.get(Number(result.lastInsertRowid));
    },

    update(id, { sku, name, description, price, stock, category_id, supplier_id }) {
      const result = updateStmt.run(
        sku,
        name,
        description,
        price,
        stock,
        category_id,
        supplier_id,
        id
      );
      if (Number(result.changes) === 0) {
        return null;
      }
      return findByIdStmt.get(id);
    },

    remove(id) {
      const result = deleteStmt.run(id);
      return Number(result.changes) > 0;
    }
  };
}
