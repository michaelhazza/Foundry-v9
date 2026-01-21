// server/routes/processing.routes.ts
// Processing configuration routes (nested under /api/projects/:projectId)

import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth';
import { sendSuccess } from '../lib/response';
import { parseIntParam } from '../lib/validation';
import { updateProcessingConfigSchema } from '@shared/validators';
import {
  getProcessingConfig,
  updateProcessingConfig,
} from '../services/processing.service';

const router = Router({ mergeParams: true }); // Enable access to :projectId

// All routes require authentication
router.use(requireAuth);

// GET /api/projects/:projectId/processing-config
router.get(
  '/processing-config',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.projectId, 'projectId');

      const config = await getProcessingConfig(projectId, req.user!.organizationId);

      sendSuccess(res, config);
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/projects/:projectId/processing-config
router.patch(
  '/processing-config',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.projectId, 'projectId');
      const data = updateProcessingConfigSchema.parse(req.body);

      const config = await updateProcessingConfig(
        projectId,
        req.user!.organizationId,
        data
      );

      sendSuccess(res, config);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
