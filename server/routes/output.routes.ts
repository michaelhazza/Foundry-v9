// server/routes/output.routes.ts
// Output routes (nested under /api/runs/:runId/output)

import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth';
import { sendSuccess } from '../lib/response';
import { parseIntParam, parseQueryInt } from '../lib/validation';
import {
  getOutputMeta,
  previewOutput,
  getOutputData,
  getOutputStatistics,
} from '../services/output.service';

const router = Router({ mergeParams: true }); // Enable access to :runId

// All routes require authentication
router.use(requireAuth);

// GET /api/runs/:runId/output
router.get(
  '/',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = parseIntParam(req.params.runId, 'runId');

      const meta = await getOutputMeta(runId, req.user!.organizationId);

      sendSuccess(res, meta);
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/runs/:runId/output/preview
router.get(
  '/preview',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = parseIntParam(req.params.runId, 'runId');
      const limit = parseQueryInt(req.query.limit as string, 10, 'limit');
      const offset = parseQueryInt(req.query.offset as string, 0, 'offset');

      const result = await previewOutput(runId, req.user!.organizationId, {
        limit: Math.min(limit, 100),
        offset,
      });

      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/runs/:runId/output/download
router.get(
  '/download',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = parseIntParam(req.params.runId, 'runId');
      const format = (req.query.format as 'json' | 'jsonl') || 'jsonl';

      if (format !== 'json' && format !== 'jsonl') {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Format must be "json" or "jsonl"',
          },
        });
      }

      const { data, filename, contentType } = await getOutputData(
        runId,
        req.user!.organizationId,
        format
      );

      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(data);
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/runs/:runId/output/statistics
router.get(
  '/statistics',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = parseIntParam(req.params.runId, 'runId');

      const statistics = await getOutputStatistics(runId, req.user!.organizationId);

      sendSuccess(res, statistics);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
