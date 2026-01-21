// server/routes/run.routes.ts
// Processing run routes (nested under /api/projects/:projectId/runs)

import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth';
import { sendSuccess, sendAccepted, sendPaginated } from '../lib/response';
import { parseIntParam, parsePaginationParams } from '../lib/validation';
import {
  listRuns,
  createRun,
  getRun,
} from '../services/processing.service';

const router = Router({ mergeParams: true }); // Enable access to :projectId

// All routes require authentication
router.use(requireAuth);

// GET /api/projects/:projectId/runs
router.get(
  '/',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.projectId, 'projectId');
      const { page, limit, offset } = parsePaginationParams(req.query as Record<string, string>);
      const status = req.query.status as string | undefined;

      const result = await listRuns(projectId, req.user!.organizationId, {
        status,
        page,
        limit,
        offset,
      });

      sendPaginated(res, result.runs, result.pagination);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/projects/:projectId/runs
router.post(
  '/',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.projectId, 'projectId');

      const run = await createRun(
        projectId,
        req.user!.organizationId,
        req.user!.userId
      );

      sendAccepted(res, run);
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/projects/:projectId/runs/:id
router.get(
  '/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.projectId, 'projectId');
      const runId = parseIntParam(req.params.id, 'id');

      const run = await getRun(runId, projectId, req.user!.organizationId);

      sendSuccess(res, run);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
