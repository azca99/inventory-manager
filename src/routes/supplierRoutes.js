import { Router } from 'express';
import { createSupplierRepository } from '../repositories/supplierRepository.js';
import { createSupplierController } from '../controllers/supplierController.js';

export function createSupplierRouter(db) {
  const router = Router();
  const repository = createSupplierRepository(db);
  const controller = createSupplierController(repository);

  router.get('/', controller.list);
  router.get('/:id', controller.getById);
  router.post('/', controller.create);
  router.put('/:id', controller.update);
  router.delete('/:id', controller.remove);

  return router;
}
