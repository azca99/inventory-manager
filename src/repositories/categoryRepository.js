import { escapeLikePattern } from '../validators/common.js';

export function createCategoryRepository(db) {
  const selectBase = `
    SELECT
      c.id,
      c.name,
      c.description,
      c.created_at,
      c.updated_at,
      COUNT(p.id) AS product_count
    FROM categories c
    LEFT JOIN products p ON p.category_id = c.id
  `;

  const findByIdStmt = db.prepare(`
    ${selectBase}
    WHERE c.id = ?
    GROUP BY c.id
  `);

  const findAllStmt = db.prepare(`
    ${selectBase}
    GROUP BY c.id
    ORDER BY c.name COLLATE NOCASE ASC
  `);

  const findBySearchStmt = db.prepare(`
    ${selectBase}
    WHERE c.name LIKE ? ESCAPE '\\' OR c.description LIKE ? ESCAPE '\\'
    GROUP BY c.id
    ORDER BY c.name COLLATE NOCASE ASC
  `);

  const insertStmt = db.prepare(`
    INSERT INTO categories (name, description)
    VALUES (?, ?)
  `);

  const updateStmt = db.prepare(`
    UPDATE categories
    SET name = ?, description = ?, updated_at = datetime('now')
    WHERE id = ?
  `);

  const deleteStmt = db.prepare(`
    DELETE FROM categories WHERE id = ?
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

    create({ name, description }) {
      const result = insertStmt.run(name, description);
      return findByIdStmt.get(Number(result.lastInsertRowid));
    },

    update(id, { name, description }) {
      const result = updateStmt.run(name, description, id);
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
