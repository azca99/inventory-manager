import { Router } from 'express';
import { createProductRepository } from '../repositories/productRepository.js';
import { createProductController } from '../controllers/productController.js';

export function createProductRouter(db) {
  const router = Router();
  const repository = createProductRepository(db);
  const controller = createProductController(repository);

  router.get('/', controller.list);
  router.get('/:id', controller.getById);
  router.post('/', controller.create);
  router.put('/:id', controller.update);
  router.delete('/:id', controller.remove);

  return router;
}
