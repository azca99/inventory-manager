import { escapeLikePattern } from '../validators/common.js';

export function createSupplierRepository(db) {
  const selectBase = `
    SELECT
      s.id,
      s.name,
      s.email,
      s.phone,
      s.address,
      s.created_at,
      s.updated_at,
      COUNT(p.id) AS product_count
    FROM suppliers s
    LEFT JOIN products p ON p.supplier_id = s.id
  `;

  const findByIdStmt = db.prepare(`
    ${selectBase}
    WHERE s.id = ?
    GROUP BY s.id
  `);

  const findAllStmt = db.prepare(`
    ${selectBase}
    GROUP BY s.id
    ORDER BY s.name COLLATE NOCASE ASC
  `);

  const findBySearchStmt = db.prepare(`
    ${selectBase}
    WHERE s.name LIKE ? ESCAPE '\\' OR s.email LIKE ? ESCAPE '\\'
    GROUP BY s.id
    ORDER BY s.name COLLATE NOCASE ASC
  `);

  const insertStmt = db.prepare(`
    INSERT INTO suppliers (name, email, phone, address)
    VALUES (?, ?, ?, ?)
  `);

  const updateStmt = db.prepare(`
    UPDATE suppliers
    SET name = ?, email = ?, phone = ?, address = ?, updated_at = datetime('now')
    WHERE id = ?
  `);

  const deleteStmt = db.prepare(`
    DELETE FROM suppliers WHERE id = ?
  `);

  return {
    findAll({ search = '' } = {}) {
      if (!search) {
        return findAllStmt.all();
      }
      const pattern = `%${escapeLikePattern(search)}%`;
      return findBySearchStmt.all(pattern, pattern);
    },

    findById(id) {
      return findByIdStmt.get(id) ?? null;
    },

    create({ name, email, phone, address }) {
      const result = insertStmt.run(name, email, phone, address);
      return findByIdStmt.get(Number(result.lastInsertRowid));
    },

    update(id, { name, email, phone, address }) {
      const result = updateStmt.run(name, email, phone, address, id);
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
