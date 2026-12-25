import { AppError } from '../middlewares/errorHandler.js';
import {
  parseOptionalSearchQuery,
  parsePositiveIntId
} from '../validators/common.js';
import { validateSupplierPayload } from '../validators/supplierValidator.js';

export function createSupplierController(supplierRepository) {
  return {
    list(req, res, next) {
      try {
        const search = parseOptionalSearchQuery(req.query.search);
        const suppliers = supplierRepository.findAll({ search });
        res.status(200).json({
          data: suppliers,
          meta: { total: suppliers.length }
        });
      } catch (err) {
        next(err);
      }
    },

    getById(req, res, next) {
      try {
        const id = parsePositiveIntId(req.params.id);
        const supplier = supplierRepository.findById(id);
        if (!supplier) {
          throw new AppError(404, 'NOT_FOUND', 'Proveedor no encontrado.');
        }
        res.status(200).json({ data: supplier });
      } catch (err) {
        next(err);
      }
    },

    create(req, res, next) {
      try {
        const payload = validateSupplierPayload(req.body);
        const created = supplierRepository.create(payload);
        res.status(201).json({ data: created });
      } catch (err) {
        next(err);
      }
    },

    update(req, res, next) {
      try {
        const id = parsePositiveIntId(req.params.id);
        const payload = validateSupplierPayload(req.body);
        const updated = supplierRepository.update(id, payload);
        if (!updated) {
          throw new AppError(404, 'NOT_FOUND', 'Proveedor no encontrado.');
        }
        res.status(200).json({ data: updated });
      } catch (err) {
        next(err);
      }
    },

    remove(req, res, next) {
      try {
        const id = parsePositiveIntId(req.params.id);
        const deleted = supplierRepository.remove(id);
        if (!deleted) {
          throw new AppError(404, 'NOT_FOUND', 'Proveedor no encontrado.');
        }
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    }
  };
}
