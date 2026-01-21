// server/routes/source.routes.ts
// Source routes (nested under /api/projects/:projectId/sources)

import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/auth';
import { uploadRateLimit } from '../middleware/rate-limit';
import { sendSuccess, sendCreated, sendNoContent, sendPaginated } from '../lib/response';
import { parseIntParam, parsePaginationParams, parseQueryInt } from '../lib/validation';
import {
  listSources,
  createSourceFromFile,
  getSource,
  deleteSource,
  previewSource,
} from '../services/source.service';

const router = Router({ mergeParams: true }); // Enable access to :projectId

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB
  },
});

// All routes require authentication
router.use(requireAuth);

// GET /api/projects/:projectId/sources
router.get(
  '/',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.projectId, 'projectId');
      const { page, limit, offset } = parsePaginationParams(req.query as Record<string, string>);
      const status = req.query.status as string | undefined;

      const result = await listSources(projectId, req.user!.organizationId, {
        status,
        page,
        limit,
        offset,
      });

      sendPaginated(res, result.sources, result.pagination);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/projects/:projectId/sources
router.post(
  '/',
  uploadRateLimit,
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.projectId, 'projectId');

      if (!req.file) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'No file provided',
          },
        });
      }

      const source = await createSourceFromFile(
        projectId,
        req.user!.organizationId,
        {
          originalname: req.file.originalname,
          buffer: req.file.buffer,
          mimetype: req.file.mimetype,
          size: req.file.size,
        }
      );

      sendCreated(res, source);
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/projects/:projectId/sources/:id
router.get(
  '/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.projectId, 'projectId');
      const sourceId = parseIntParam(req.params.id, 'id');

      const source = await getSource(sourceId, projectId, req.user!.organizationId);

      sendSuccess(res, source);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/projects/:projectId/sources/:id
router.delete(
  '/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.projectId, 'projectId');
      const sourceId = parseIntParam(req.params.id, 'id');

      await deleteSource(sourceId, projectId, req.user!.organizationId);

      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/projects/:projectId/sources/:id/preview
router.get(
  '/:id/preview',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const projectId = parseIntParam(req.params.projectId, 'projectId');
      const sourceId = parseIntParam(req.params.id, 'id');
      const limit = parseQueryInt(req.query.limit as string, 10, 'limit');

      const result = await previewSource(
        sourceId,
        projectId,
        req.user!.organizationId,
        Math.min(limit, 100)
      );

      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
