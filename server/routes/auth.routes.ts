// server/routes/auth.routes.ts
// Authentication routes

import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth';
import { authRateLimit } from '../middleware/rate-limit';
import { sendSuccess, sendCreated, sendNoContent } from '../lib/response';
import {
  loginSchema,
  registerSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from '@shared/validators';
import {
  registerUser,
  loginUser,
  getCurrentUser,
  updateProfile,
  requestPasswordReset,
  validateResetToken,
  resetPassword,
} from '../services/auth.service';

const router = Router();

// POST /api/auth/register
router.post(
  '/register',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = registerSchema.parse(req.body);
      const result = await registerUser(
        data.email,
        data.password,
        data.name,
        data.inviteToken
      );
      sendCreated(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/auth/login
router.post(
  '/login',
  authRateLimit,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = loginSchema.parse(req.body);
      const result = await loginUser(data.email, data.password);
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/auth/logout
router.post(
  '/logout',
  requireAuth,
  async (_req: Request, res: Response) => {
    // Client-side token removal - just return 204
    sendNoContent(res);
  }
);

// GET /api/auth/me
router.get(
  '/me',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await getCurrentUser(req.user!.userId);
      sendSuccess(res, user);
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/auth/profile
router.patch(
  '/profile',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = updateProfileSchema.parse(req.body);
      const user = await updateProfile(req.user!.userId, data);
      sendSuccess(res, user);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/auth/forgot-password
router.post(
  '/forgot-password',
  authRateLimit,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = forgotPasswordSchema.parse(req.body);
      await requestPasswordReset(data.email);
      // Always return success to prevent email enumeration
      sendSuccess(res, { message: 'If the email exists, a reset link has been sent' });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/auth/reset-password/:token
router.get(
  '/reset-password/:token',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await validateResetToken(req.params.token);
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/auth/reset-password
router.post(
  '/reset-password',
  authRateLimit,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = resetPasswordSchema.parse(req.body);
      await resetPassword(data.token, data.newPassword);
      sendSuccess(res, { message: 'Password has been reset successfully' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
