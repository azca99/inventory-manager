import { Router } from 'express';
import { createCategoryRepository } from '../repositories/categoryRepository.js';
import { createCategoryController } from '../controllers/categoryController.js';

export function createCategoryRouter(db) {
  const router = Router();
  const repository = createCategoryRepository(db);
  const controller = createCategoryController(repository);

  router.get('/', controller.list);
  router.get('/:id', controller.getById);
  router.post('/', controller.create);
  router.put('/:id', controller.update);
  router.delete('/:id', controller.remove);

  return router;
}
