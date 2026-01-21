// server/middleware/rate-limit.ts
// Rate limiting middleware using express-rate-limit

import rateLimit from 'express-rate-limit';
import { config } from '../config';

// Global rate limiter: 100 requests per 15 minutes
export const globalRateLimit = rateLimit({
  windowMs: config.rateLimit.global.windowMs,
  max: config.rateLimit.global.max,
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: true, // Return `X-RateLimit-*` headers for legacy support
  message: {
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests, please try again later',
    },
  },
});

// Auth rate limiter: 5 requests per 15 minutes (for login, register, password reset)
export const authRateLimit = rateLimit({
  windowMs: config.rateLimit.auth.windowMs,
  max: config.rateLimit.auth.max,
  standardHeaders: true,
  legacyHeaders: true,
  message: {
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many authentication attempts, please try again later',
    },
  },
  keyGenerator: (req) => {
    // Use IP + email for more granular rate limiting
    const email = req.body?.email || '';
    return `${req.ip}-${email}`;
  },
});

// Upload rate limiter: 10 uploads per 15 minutes
export const uploadRateLimit = rateLimit({
  windowMs: config.rateLimit.upload.windowMs,
  max: config.rateLimit.upload.max,
  standardHeaders: true,
  legacyHeaders: true,
  message: {
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many uploads, please try again later',
    },
  },
});
