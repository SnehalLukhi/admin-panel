import * as svc from '../services.js';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { assertCategoryId, parseListQuery } from '../validators/image.validator.js';
import { sendJson } from './helpers.js';
import { catalogSourceEnabled, fetchCatalog, relay } from '../catalogSource.js';

export const getCategories = asyncHandler(async (req, res) => {
  if (catalogSourceEnabled()) return relay(res, await fetchCatalog(req, '/categories'));
  sendJson(res, await svc.categoriesJson());
});

export const getCategoryById = asyncHandler(async (req, res) => {
  const id = assertCategoryId(req.params.id);
  if (catalogSourceEnabled()) return relay(res, await fetchCatalog(req, `/categories/${encodeURIComponent(id)}`));
  sendJson(res, await svc.categoryJson(id));
});

// GET /api/categories/:id/items -> the content of one category (admin-managed catalog only)
export const getCategoryItems = asyncHandler(async (req, res) => {
  const id = assertCategoryId(req.params.id);
  if (catalogSourceEnabled()) return relay(res, await fetchCatalog(req, `/categories/${encodeURIComponent(id)}/items`));
  sendJson(res, await svc.imagesJson(parseListQuery({ ...req.query, category: id })));
});
