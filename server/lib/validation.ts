// server/lib/validation.ts
// Validation helpers for URL parameters and pagination
// CRITICAL: Use these instead of direct parseInt to prevent NaN database errors

import { BadRequestError } from '../errors';

/**
 * Parse and validate an integer URL parameter.
 * @param value - The raw string value from req.params
 * @param paramName - Parameter name for error messages
 * @returns The parsed integer
 * @throws BadRequestError if invalid
 *
 * @example
 * // In route handler:
 * const projectId = parseIntParam(req.params.projectId, 'projectId');
 */
export function parseIntParam(value: string, paramName: string): number {
  const parsed = parseInt(value, 10);

  if (!Number.isFinite(parsed) || parsed < 1) {
    throw new BadRequestError(
      `Invalid ${paramName}`,
      'INVALID_ID',
      [{ field: paramName, message: `${paramName} must be a positive integer` }]
    );
  }

  return parsed;
}

/**
 * Parse optional integer query parameter with default.
 * @param value - The raw string value from req.query
 * @param defaultValue - Default if not provided
 * @param paramName - Parameter name for error messages
 * @returns The parsed integer or default
 */
export function parseQueryInt(
  value: string | undefined,
  defaultValue: number,
  paramName: string
): number {
  if (value === undefined || value === '') {
    return defaultValue;
  }

  const parsed = parseInt(value, 10);

  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new BadRequestError(
      `Invalid ${paramName}`,
      'VALIDATION_ERROR',
      [{ field: paramName, message: `${paramName} must be a non-negative integer` }]
    );
  }

  return parsed;
}

/**
 * Standard pagination parameters.
 */
export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

/**
 * Parse pagination query parameters.
 * @param query - The req.query object
 * @returns Parsed pagination parameters
 *
 * @example
 * const { page, limit, offset } = parsePaginationParams(req.query);
 */
export function parsePaginationParams(
  query: Record<string, string | undefined>
): PaginationParams {
  const page = parseQueryInt(query.page, 1, 'page');
  const limit = Math.min(parseQueryInt(query.per_page || query.limit, 20, 'per_page'), 100);
  const offset = (page - 1) * limit;

  return { page, limit, offset };
}

/**
 * Build pagination metadata for response.
 */
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

export function buildPaginationMeta(
  page: number,
  limit: number,
  total: number
): PaginationMeta {
  const totalPages = Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasMore: page < totalPages,
  };
}
