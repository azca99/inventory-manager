import { Router } from 'express';
import { createCategoryRouter } from './categoryRoutes.js';
import { createSupplierRouter } from './supplierRoutes.js';
import { createProductRouter } from './productRoutes.js';
import { apiNotFoundHandler } from '../middlewares/errorHandler.js';

export function createApiRouter(db) {
  const router = Router();
  const healthCheckStmt = db.prepare('SELECT 1 AS ok');
  const foreignKeysStmt = db.prepare('PRAGMA foreign_keys');

  router.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  router.get('/health', (req, res, next) => {
    try {
      const check = healthCheckStmt.get();
      const fk = foreignKeysStmt.get();
      res.status(200).json({
        data: {
          status: 'ok',
          database: check?.ok === 1 ? 'connected' : 'error',
          foreign_keys: fk?.foreign_keys === 1
        }
      });
    } catch (err) {
      next(err);
    }
  });

  router.use('/categories', createCategoryRouter(db));
  router.use('/suppliers', createSupplierRouter(db));
  router.use('/products', createProductRouter(db));
  router.use(apiNotFoundHandler);

  return router;
}
