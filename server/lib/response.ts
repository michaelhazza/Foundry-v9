// server/lib/response.ts
// Response helpers for consistent API envelope format
// Per Architecture Section 6 - MANDATORY response envelope structure

import { Response } from 'express';
import { PaginationMeta } from './validation';

/**
 * Standard success response (200 OK)
 * Use for: GET single resource, PATCH updates
 */
export function sendSuccess<T>(res: Response, data: T): void {
  res.status(200).json({
    data,
    meta: {
      timestamp: new Date().toISOString(),
    },
  });
}

/**
 * Created response (201 Created)
 * Use for: POST creating new resources
 */
export function sendCreated<T>(res: Response, data: T): void {
  res.status(201).json({
    data,
    meta: {
      timestamp: new Date().toISOString(),
    },
  });
}

/**
 * Accepted response (202 Accepted)
 * Use for: Async operations (processing runs, sync jobs)
 */
export function sendAccepted<T>(res: Response, data: T): void {
  res.status(202).json({
    data,
    meta: {
      timestamp: new Date().toISOString(),
    },
  });
}

/**
 * No content response (204 No Content)
 * Use for: DELETE operations, logout
 */
export function sendNoContent(res: Response): void {
  res.status(204).send();
}

/**
 * Paginated response (200 OK with pagination)
 * Use for: GET list endpoints
 */
export function sendPaginated<T>(
  res: Response,
  data: T[],
  pagination: PaginationMeta
): void {
  res.status(200).json({
    data,
    pagination,
    meta: {
      timestamp: new Date().toISOString(),
    },
  });
}

/**
 * Error response helper (used by error handler middleware)
 * Per Constitution Section C error envelope format
 */
export function sendError(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details?: Array<{ field?: string; message: string }>
): void {
  res.status(statusCode).json({
    error: {
      code,
      message,
      ...(details && details.length > 0 ? { details } : {}),
    },
  });
}
