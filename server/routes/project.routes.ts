// server/routes/project.routes.ts
// Project routes

import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth';
import { sendSuccess, sendCreated, sendNoContent, sendPaginated } from '../lib/response';
import { parseIntParam, parsePaginationParams } from '../lib/validation';
import { createProjectSchema, updateProjectSchema } from '@shared/validators';
import {
  listProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
} from '../services/project.service';

const router = Router();

// All routes require authentication
router.use(requireAuth);

// GET /api/projects
router.get(
  '/',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit, offset } = parsePaginationParams(req.query as Record<string, string>);
      const search = req.query.search as string | undefined;

      const result = await listProjects(req.user!.organizationId, {
        search,
        page,
        limit,
        offset,
      });

      sendPaginated(res, result.projects, result.pagination);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/projects
router.post(
  '/',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = createProjectSchema.parse(req.body);

      const project = await createProject(req.user!.organizationId, data);

      sendCreated(res, project);
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/projects/:id
router.get(
  '/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.id, 'id');

      const project = await getProject(projectId, req.user!.organizationId);

      sendSuccess(res, project);
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/projects/:id
router.patch(
  '/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.id, 'id');
      const data = updateProjectSchema.parse(req.body);

      const project = await updateProject(projectId, req.user!.organizationId, data);

      sendSuccess(res, project);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/projects/:id
router.delete(
  '/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.id, 'id');

      await deleteProject(projectId, req.user!.organizationId);

      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
