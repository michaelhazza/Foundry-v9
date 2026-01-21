// server/routes/organisation.routes.ts
// Organisation routes - member and invitation management

import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { authRateLimit } from '../middleware/rate-limit';
import { sendSuccess, sendCreated, sendNoContent, sendPaginated } from '../lib/response';
import { parseIntParam, parsePaginationParams } from '../lib/validation';
import { inviteUserSchema, updateMemberRoleSchema } from '@shared/validators';
import {
  listMembers,
  updateMemberRole,
  removeMember,
  listInvitations,
  createInvitation,
  resendInvitation,
  deleteInvitation,
} from '../services/organisation.service';

const router = Router();

// All routes require authentication
router.use(requireAuth);

// GET /api/organisations/members
router.get(
  '/members',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit, offset } = parsePaginationParams(req.query as Record<string, string>);
      const search = req.query.search as string | undefined;

      const result = await listMembers(req.user!.organizationId, {
        search,
        page,
        limit,
        offset,
      });

      sendPaginated(res, result.members, result.pagination);
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/organisations/members/:userId/role
router.patch(
  '/members/:userId/role',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = parseIntParam(req.params.userId, 'userId');
      const data = updateMemberRoleSchema.parse(req.body);

      const member = await updateMemberRole(
        req.user!.organizationId,
        userId,
        data.role,
        req.user!.userId
      );

      sendSuccess(res, member);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/organisations/members/:userId
router.delete(
  '/members/:userId',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = parseIntParam(req.params.userId, 'userId');

      await removeMember(req.user!.organizationId, userId, req.user!.userId);

      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/organisations/invitations
router.get(
  '/invitations',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit, offset } = parsePaginationParams(req.query as Record<string, string>);
      const status = req.query.status as 'pending' | 'expired' | 'used' | undefined;

      const result = await listInvitations(req.user!.organizationId, {
        status,
        page,
        limit,
        offset,
      });

      sendPaginated(res, result.invitations, result.pagination);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/organisations/invitations
router.post(
  '/invitations',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = inviteUserSchema.parse(req.body);

      const invitation = await createInvitation(
        req.user!.organizationId,
        req.user!.userId,
        data.email,
        data.role
      );

      sendCreated(res, invitation);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/organisations/invitations/:id/resend
router.post(
  '/invitations/:id/resend',
  requireAdmin,
  authRateLimit,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const invitationId = parseIntParam(req.params.id, 'id');

      const invitation = await resendInvitation(
        req.user!.organizationId,
        invitationId,
        req.user!.userId
      );

      sendSuccess(res, invitation);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/organisations/invitations/:id
router.delete(
  '/invitations/:id',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const invitationId = parseIntParam(req.params.id, 'id');

      await deleteInvitation(req.user!.organizationId, invitationId);

      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
