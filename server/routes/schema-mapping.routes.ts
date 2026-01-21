// server/routes/schema-mapping.routes.ts
// Schema mapping routes (nested under /api/sources/:sourceId/schema-mapping)

import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth';
import { sendSuccess } from '../lib/response';
import { parseIntParam } from '../lib/validation';
import { updateSchemaMappingSchema } from '@shared/validators';
import {
  getSchemaMapping,
  updateSchemaMapping,
  previewMappedData,
} from '../services/schema-mapping.service';

const router = Router({ mergeParams: true }); // Enable access to :sourceId

// All routes require authentication
router.use(requireAuth);

// GET /api/sources/:sourceId/schema-mapping
router.get(
  '/',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sourceId = parseIntParam(req.params.sourceId, 'sourceId');

      const result = await getSchemaMapping(sourceId, req.user!.organizationId);

      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// PUT /api/sources/:sourceId/schema-mapping
router.put(
  '/',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sourceId = parseIntParam(req.params.sourceId, 'sourceId');
      const data = updateSchemaMappingSchema.parse(req.body);

      const mapping = await updateSchemaMapping(sourceId, req.user!.organizationId, data);

      sendSuccess(res, mapping);
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/sources/:sourceId/schema-mapping/preview
router.get(
  '/preview',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sourceId = parseIntParam(req.params.sourceId, 'sourceId');

      const result = await previewMappedData(sourceId, req.user!.organizationId);

      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
