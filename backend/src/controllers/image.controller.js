import * as svc from '../services.js';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { parseListQuery, assertImageId } from '../validators/image.validator.js';
import { sendJson } from './helpers.js';
import { catalogSourceEnabled, fetchCatalog, relay } from '../catalogSource.js';

export const getImages = asyncHandler(async (req, res) => {
  if (catalogSourceEnabled()) return relay(res, await fetchCatalog(req, '/images'));
  const query = parseListQuery(req.query);
  sendJson(res, await svc.imagesJson(query));
});

export const getImageById = asyncHandler(async (req, res) => {
  const id = assertImageId(req.params.id);
  if (catalogSourceEnabled()) return relay(res, await fetchCatalog(req, `/images/${encodeURIComponent(id)}`), 300);
  sendJson(res, await svc.imageJson(id), 300);
});
