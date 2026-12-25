import { AppError } from '../middlewares/errorHandler.js';
import {
  parseOptionalSearchQuery,
  parsePositiveIntId
} from '../validators/common.js';
import { validateCategoryPayload } from '../validators/categoryValidator.js';

export function createCategoryController(categoryRepository) {
  return {
    list(req, res, next) {
      try {
        const search = parseOptionalSearchQuery(req.query.search);
        const categories = categoryRepository.findAll({ search });
        res.status(200).json({
          data: categories,
          meta: { total: categories.length }
        });
      } catch (err) {
        next(err);
      }
    },

    getById(req, res, next) {
      try {
        const id = parsePositiveIntId(req.params.id);
        const category = categoryRepository.findById(id);
        if (!category) {
          throw new AppError(404, 'NOT_FOUND', 'Categoría no encontrada.');
        }
        res.status(200).json({ data: category });
      } catch (err) {
        next(err);
      }
    },

    create(req, res, next) {
      try {
        const payload = validateCategoryPayload(req.body);
        const created = categoryRepository.create(payload);
        res.status(201).json({ data: created });
      } catch (err) {
        next(err);
      }
    },

    update(req, res, next) {
      try {
        const id = parsePositiveIntId(req.params.id);
        const payload = validateCategoryPayload(req.body);
        const updated = categoryRepository.update(id, payload);
        if (!updated) {
          throw new AppError(404, 'NOT_FOUND', 'Categoría no encontrada.');
        }
        res.status(200).json({ data: updated });
      } catch (err) {
        next(err);
      }
    },

    remove(req, res, next) {
      try {
        const id = parsePositiveIntId(req.params.id);
        const deleted = categoryRepository.remove(id);
        if (!deleted) {
          throw new AppError(404, 'NOT_FOUND', 'Categoría no encontrada.');
        }
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    }
  };
}
