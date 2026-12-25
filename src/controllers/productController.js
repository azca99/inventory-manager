import { AppError } from '../middlewares/errorHandler.js';
import {
  parseOptionalPositiveIntQuery,
  parseOptionalSearchQuery,
  parsePositiveIntId
} from '../validators/common.js';
import { validateProductPayload } from '../validators/productValidator.js';

export function createProductController(productRepository) {
  return {
    list(req, res, next) {
      try {
        const search = parseOptionalSearchQuery(req.query.search);
        const categoryId = parseOptionalPositiveIntQuery(
          req.query.category_id,
          'category_id'
        );
        const supplierId = parseOptionalPositiveIntQuery(
          req.query.supplier_id,
          'supplier_id'
        );

        const products = productRepository.findAll({
          search,
          categoryId,
          supplierId
        });
        res.status(200).json({
          data: products,
          meta: { total: products.length }
        });
      } catch (err) {
        next(err);
      }
    },

    getById(req, res, next) {
      try {
        const id = parsePositiveIntId(req.params.id);
        const product = productRepository.findById(id);
        if (!product) {
          throw new AppError(404, 'NOT_FOUND', 'Producto no encontrado.');
        }
        res.status(200).json({ data: product });
      } catch (err) {
        next(err);
      }
    },

    create(req, res, next) {
      try {
        const payload = validateProductPayload(req.body);
        const created = productRepository.create(payload);
        res.status(201).json({ data: created });
      } catch (err) {
        next(err);
      }
    },

    update(req, res, next) {
      try {
        const id = parsePositiveIntId(req.params.id);
        const payload = validateProductPayload(req.body);
        const updated = productRepository.update(id, payload);
        if (!updated) {
          throw new AppError(404, 'NOT_FOUND', 'Producto no encontrado.');
        }
        res.status(200).json({ data: updated });
      } catch (err) {
        next(err);
      }
    },

    remove(req, res, next) {
      try {
        const id = parsePositiveIntId(req.params.id);
        const deleted = productRepository.remove(id);
        if (!deleted) {
          throw new AppError(404, 'NOT_FOUND', 'Producto no encontrado.');
        }
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    }
  };
}
