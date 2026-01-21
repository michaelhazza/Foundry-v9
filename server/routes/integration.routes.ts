// server/routes/integration.routes.ts
// Integration routes (nested under /api/projects/:projectId/integrations)

import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth';
import { authRateLimit } from '../middleware/rate-limit';
import { sendSuccess, sendCreated, sendNoContent, sendAccepted } from '../lib/response';
import { parseIntParam } from '../lib/validation';
import { createIntegrationSchema, updateIntegrationSchema } from '@shared/validators';
import {
  listIntegrations,
  createIntegration,
  getIntegration,
  updateIntegration,
  deleteIntegration,
  testIntegration,
  syncIntegration,
} from '../services/integration.service';

const router = Router({ mergeParams: true }); // Enable access to :projectId

// All routes require authentication
router.use(requireAuth);

// GET /api/projects/:projectId/integrations
router.get(
  '/',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.projectId, 'projectId');

      const integrationsList = await listIntegrations(projectId, req.user!.organizationId);

      sendSuccess(res, integrationsList);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/projects/:projectId/integrations
router.post(
  '/',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.projectId, 'projectId');
      const data = createIntegrationSchema.parse(req.body);

      const integration = await createIntegration(
        projectId,
        req.user!.organizationId,
        data
      );

      sendCreated(res, integration);
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/projects/:projectId/integrations/:id
router.get(
  '/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.projectId, 'projectId');
      const integrationId = parseIntParam(req.params.id, 'id');

      const integration = await getIntegration(
        integrationId,
        projectId,
        req.user!.organizationId
      );

      sendSuccess(res, integration);
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/projects/:projectId/integrations/:id
router.patch(
  '/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.projectId, 'projectId');
      const integrationId = parseIntParam(req.params.id, 'id');
      const data = updateIntegrationSchema.parse(req.body);

      const integration = await updateIntegration(
        integrationId,
        projectId,
        req.user!.organizationId,
        data
      );

      sendSuccess(res, integration);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/projects/:projectId/integrations/:id
router.delete(
  '/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.projectId, 'projectId');
      const integrationId = parseIntParam(req.params.id, 'id');

      await deleteIntegration(integrationId, projectId, req.user!.organizationId);

      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/projects/:projectId/integrations/:id/test
router.post(
  '/:id/test',
  authRateLimit,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.projectId, 'projectId');
      const integrationId = parseIntParam(req.params.id, 'id');

      const result = await testIntegration(
        integrationId,
        projectId,
        req.user!.organizationId
      );

      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/projects/:projectId/integrations/:id/sync
router.post(
  '/:id/sync',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.projectId, 'projectId');
      const integrationId = parseIntParam(req.params.id, 'id');

      const result = await syncIntegration(
        integrationId,
        projectId,
        req.user!.organizationId
      );

      sendAccepted(res, result);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
